"""Configurazione da interfaccia."""
from __future__ import annotations

import asyncio
import ipaddress
import logging
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.const import CONF_HOST
from homeassistant.core import callback
from homeassistant.helpers import selector
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from homeassistant.components import network

from .api import CandyApi, CandyConnectionError, CandyKeyError
from .crypto import appliance_of, decrypt_hex, find_key, parse_json
from .const import (
    CONF_APPLIANCE,
    DISHWASHER,
    CONF_FILTER_EVERY, CONF_KEY, CONF_LOG, CONF_MODE, CONF_POWER, CONF_POWER_THRESHOLD,
    CONF_CLEANER_EVERY, CONF_PRICE, CONF_PRICE_ENTITY, CONF_REPAIRS, CONF_SCAN, CONF_TABLETS_ALWAYS, CONF_TABLETS_LOW,
    DEFAULT_CLEANER_EVERY, DEFAULT_FILTER_EVERY, DEFAULT_LOG, DEFAULT_REPAIRS, DEFAULT_TABLETS_ALWAYS, DEFAULT_TABLETS_LOW,
    DEFAULT_POWER_THRESHOLD, DEFAULT_SCAN, DOMAIN,
)

_LOGGER = logging.getLogger(__name__)


async def _async_probe(hass, host: str, manual_key: str | None) -> tuple[dict | None, dict[str, str]]:
    """Prova a leggere la lavastoviglie: restituisce i dati della voce oppure gli errori."""
    api = CandyApi(async_get_clientsession(hass), host, manual_key)
    try:
        mode, key = await api.async_detect()
        status = await api.async_get_status()
    except CandyConnectionError:
        return None, {"base": "cannot_connect"}
    except CandyKeyError:
        return None, {"base": "invalid_key"}
    except Exception:  # noqa: BLE001
        _LOGGER.exception("Errore imprevisto")
        return None, {"base": "unknown"}
    appliance = api.appliance or "unknown"
    _LOGGER.info("Candy Simply-Fi Plus %s: %s, modo=%s campi=%s", host, appliance, mode, list(status))
    return {CONF_HOST: host, CONF_KEY: key, CONF_MODE: mode, CONF_APPLIANCE: appliance}, {}


# ---------- ricerca automatica nella rete ----------
# 1) si cerca chi ha la porta 80 aperta (veloce); 2) solo a quelli si chiede
#    http-read.json con un'attesa lunga, perché il modulo WiFi Candy è lento.
PORT_TIMEOUT = 2        # secondi per il controllo della porta 80
PORT_PARALLEL = 64      # indirizzi controllati contemporaneamente
HTTP_TIMEOUT = 12       # secondi di attesa per la risposta della lavastoviglie
HTTP_PARALLEL = 8
SCAN_MAX_HOSTS = 1024   # oltre (reti molto grandi) si prova solo la /24 di Home Assistant


async def _async_local_networks(hass) -> list[ipaddress.IPv4Network]:
    """Reti IPv4 locali di Home Assistant (es. 192.168.1.0/24)."""
    nets: list[ipaddress.IPv4Network] = []
    for adapter in await network.async_get_adapters(hass):
        if not adapter.get("enabled"):
            continue
        for ip in adapter.get("ipv4", []):
            try:
                net = ipaddress.ip_network(f"{ip['address']}/{ip['network_prefix']}", strict=False)
            except (KeyError, ValueError):
                continue
            if net.is_loopback or net.is_link_local:
                continue
            if net.num_addresses > SCAN_MAX_HOSTS:
                net = ipaddress.ip_network(f"{ip['address']}/24", strict=False)
            if net not in nets:
                nets.append(net)
    return nets


def _candy_kind(text: str) -> str | None:
    """Tipo di apparecchio se la risposta a http-read.json è di un modulo Candy simply-Fi, altrimenti None."""
    text = text.strip().rstrip("\x00").strip()
    data = parse_json(text)
    if data is None and len(text) >= 40 and len(text) % 2 == 0 \
            and all(c in "0123456789abcdefABCDEF" for c in text):
        key = find_key(text)
        if key is not None:
            data = parse_json(decrypt_hex(text, key))
    if not data or set(data) == {"response"}:
        return None
    return appliance_of(data)


KIND_LABELS = {
    "it": {DISHWASHER: "Lavastoviglie", "washer": "Lavatrice", "dryer": "Asciugatrice",
           "oven": "Forno", "hob": "Piano cottura", "unknown": "Apparecchio Candy",
           "exp": "sperimentale"},
    "en": {DISHWASHER: "Dishwasher", "washer": "Washing machine", "dryer": "Tumble dryer",
           "oven": "Oven", "hob": "Hob", "unknown": "Candy appliance", "exp": "experimental"},
}


def _kind_label(hass, kind: str, experimental: bool = True) -> str:
    lab = KIND_LABELS["it" if (hass.config.language or "").startswith("it") else "en"]
    name = lab.get(kind, lab["unknown"])
    return name if kind == DISHWASHER or not experimental else f"{name} ({lab['exp']})"


async def _async_port_open(host: str, port: int = 80) -> bool:
    try:
        async with asyncio.timeout(PORT_TIMEOUT):
            _reader, writer = await asyncio.open_connection(host, port)
    except Exception:  # noqa: BLE001
        return False
    writer.close()
    try:
        await writer.wait_closed()
    except Exception:  # noqa: BLE001
        pass
    return True


async def _async_scan(hass) -> dict[str, str]:
    """Prova gli indirizzi delle reti locali e restituisce quelli che rispondono come una Candy."""
    session = async_get_clientsession(hass)
    hosts = [str(h) for net in await _async_local_networks(hass) for h in net.hosts()]

    sem = asyncio.Semaphore(PORT_PARALLEL)

    async def port(host: str) -> str | None:
        async with sem:
            return host if await _async_port_open(host) else None

    open_hosts = [h for h in await asyncio.gather(*(port(h) for h in hosts)) if h]
    _LOGGER.info(
        "Candy Simply-Fi Plus: ricerca su %d indirizzi, porta 80 aperta su %s", len(hosts), open_hosts
    )

    sem_http = asyncio.Semaphore(HTTP_PARALLEL)

    async def probe(host: str) -> tuple[str, str] | None:
        async with sem_http:
            for attempt in (1, 2):  # il modulo a volte non risponde al primo tentativo
                try:
                    async with asyncio.timeout(HTTP_TIMEOUT):
                        async with session.get(f"http://{host}/http-read.json?encrypted=1") as resp:
                            status = resp.status
                            # la macchina risponde spesso con content-type errato: si leggono i byte
                            text = (await resp.read()).decode("latin-1")
                except Exception as err:  # noqa: BLE001
                    _LOGGER.debug("Candy Simply-Fi Plus: %s tentativo %d: %r", host, attempt, err)
                    await asyncio.sleep(1)
                    continue
                kind = _candy_kind(text) if status == 200 else None
                _LOGGER.info(
                    "Candy Simply-Fi Plus: %s -> HTTP %s, %d caratteri, %s",
                    host, status, len(text), f"Candy ({kind})" if kind else "non è una Candy",
                )
                return (host, kind) if kind else None
        return None

    found = dict(sorted(
        (r for r in await asyncio.gather(*(probe(h) for h in open_hosts)) if r),
        key=lambda r: ipaddress.ip_address(r[0]),
    ))
    _LOGGER.info("Candy Simply-Fi Plus: ricerca terminata, trovate %s", found or "nessuna")
    return found


# la chiave di cifratura non va mostrata in chiaro nel modulo
_PASSWORD = selector.TextSelector(
    selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD)
)


def _title(host: str) -> str:
    return f"Candy Simply-Fi Plus ({host})"


class CandyConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return CandyOptionsFlow()

    _found: dict[str, str]
    _pending: tuple[str, dict] | None = None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Primo passo: cercare la lavastoviglie nella rete o inserire l'IP a mano."""
        return self.async_show_menu(step_id="user", menu_options=["scan", "manual"])

    async def async_step_scan(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Cerca nella rete locale le lavastoviglie Candy accese."""
        configured = {e.unique_id for e in self._async_current_entries(include_ignore=False)}
        self._found = {h: k for h, k in (await _async_scan(self.hass)).items() if h not in configured}
        if not self._found:
            return await self.async_step_manual(errors={"base": "not_found"})
        return await self.async_step_pick()

    async def async_step_pick(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Sceglie una delle lavastoviglie trovate."""
        errors: dict[str, str] = {}
        if user_input is not None:
            host = user_input[CONF_HOST]
            await self.async_set_unique_id(host)
            self._abort_if_unique_id_configured()
            data, errors = await _async_probe(self.hass, host, None)
            if data is not None:
                return await self._async_finish(host, data)

        options = [
            selector.SelectOptionDict(value=h, label=f"{h} · {_kind_label(self.hass, k)}")
            for h, k in self._found.items()
        ]
        schema = vol.Schema(
            {
                vol.Required(CONF_HOST, default=next(iter(self._found))): selector.SelectSelector(
                    selector.SelectSelectorConfig(options=options, mode=selector.SelectSelectorMode.LIST)
                ),
            }
        )
        return self.async_show_form(
            step_id="pick", data_schema=schema, errors=errors,
            description_placeholders={"count": str(len(self._found))},
        )

    async def async_step_manual(
        self, user_input: dict[str, Any] | None = None, errors: dict[str, str] | None = None,
    ) -> ConfigFlowResult:
        """Inserimento manuale dell'indirizzo IP."""
        errors = dict(errors or {})
        if user_input is not None:
            host = user_input[CONF_HOST].strip()
            manual_key = (user_input.get(CONF_KEY) or "").strip() or None
            await self.async_set_unique_id(host)
            self._abort_if_unique_id_configured()

            data, errors = await _async_probe(self.hass, host, manual_key)
            if data is not None:
                return await self._async_finish(host, data)

        schema = vol.Schema(
            {
                vol.Required(CONF_HOST, default=(user_input or {}).get(CONF_HOST, "")): str,
                vol.Optional(CONF_KEY, default=(user_input or {}).get(CONF_KEY, "")): _PASSWORD,
            }
        )
        return self.async_show_form(step_id="manual", data_schema=schema, errors=errors)

    async def _async_finish(self, host: str, data: dict) -> ConfigFlowResult:
        """Lavastoviglie: crea subito la voce. Altri apparecchi: prima l'avviso "sperimentale"."""
        if data.get(CONF_APPLIANCE, DISHWASHER) == DISHWASHER:
            return self.async_create_entry(title=_title(host), data=data)
        self._pending = (host, data)
        return await self.async_step_experimental()

    async def async_step_experimental(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Apparecchio non ancora supportato: si aggiunge solo per registrare i dati."""
        host, data = self._pending
        if user_input is not None:
            return self.async_create_entry(title=f"{_kind_label(self.hass, data[CONF_APPLIANCE])} {host}", data=data)
        return self.async_show_form(
            step_id="experimental", data_schema=vol.Schema({}),
            description_placeholders={"host": host, "kind": _kind_label(self.hass, data[CONF_APPLIANCE], False).lower()},
        )

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Cambia l'indirizzo IP (o la chiave) senza rimuovere l'integrazione."""
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            host = user_input[CONF_HOST].strip()
            manual_key = (user_input.get(CONF_KEY) or "").strip() or None
            if host != entry.unique_id:
                await self.async_set_unique_id(host)
                self._abort_if_unique_id_configured()
            data, errors = await _async_probe(self.hass, host, manual_key)
            if data is not None:
                return self.async_update_reload_and_abort(
                    entry, unique_id=host, title=_title(host), data_updates=data,
                )

        schema = vol.Schema(
            {
                vol.Required(CONF_HOST, default=(user_input or entry.data).get(CONF_HOST, "")): str,
                vol.Optional(CONF_KEY, default=(user_input or {}).get(CONF_KEY, "")): _PASSWORD,
            }
        )
        return self.async_show_form(
            step_id="reconfigure", data_schema=schema, errors=errors,
            description_placeholders={"host": entry.data.get(CONF_HOST, "")},
        )


def _number(min_, max_, step, unit=None):
    # unit_of_measurement deve essere una stringa: se manca non va passato
    config = selector.NumberSelectorConfig(
        min=min_, max=max_, step=step, mode=selector.NumberSelectorMode.BOX,
    )
    if unit:
        config["unit_of_measurement"] = unit
    return selector.NumberSelector(config)


class CandyOptionsFlow(OptionsFlow):
    """Opzioni: consumi e costo, manutenzione filtro, lettura e registro."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            if (user_input.get(CONF_PRICE) is not None or user_input.get(CONF_PRICE_ENTITY)) \
                    and not user_input.get(CONF_POWER):
                errors["base"] = "price_needs_power"
            else:
                return self.async_create_entry(data=user_input)

        opts = user_input or self.config_entry.options
        currency = self.hass.config.currency
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_POWER, description={"suggested_value": opts.get(CONF_POWER)},
                ): selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor")),
                vol.Required(
                    CONF_POWER_THRESHOLD,
                    default=opts.get(CONF_POWER_THRESHOLD, DEFAULT_POWER_THRESHOLD),
                ): _number(0, 1000, 0.5, "W"),
                vol.Optional(
                    CONF_PRICE, description={"suggested_value": opts.get(CONF_PRICE)},
                ): _number(0, 10, "any", f"{currency}/kWh"),
                vol.Optional(
                    CONF_PRICE_ENTITY, description={"suggested_value": opts.get(CONF_PRICE_ENTITY)},
                ): selector.EntitySelector(
                    selector.EntitySelectorConfig(domain=["sensor", "input_number", "number"])
                ),
                vol.Required(
                    CONF_FILTER_EVERY, default=opts.get(CONF_FILTER_EVERY, DEFAULT_FILTER_EVERY),
                ): _number(0, 500, 1),
                vol.Required(
                    CONF_CLEANER_EVERY, default=opts.get(CONF_CLEANER_EVERY, DEFAULT_CLEANER_EVERY),
                ): _number(0, 500, 1),
                vol.Required(
                    CONF_TABLETS_LOW, default=opts.get(CONF_TABLETS_LOW, DEFAULT_TABLETS_LOW),
                ): _number(0, 100, 1),
                vol.Required(
                    CONF_TABLETS_ALWAYS, default=opts.get(CONF_TABLETS_ALWAYS, DEFAULT_TABLETS_ALWAYS),
                ): selector.BooleanSelector(),
                vol.Required(
                    CONF_REPAIRS, default=opts.get(CONF_REPAIRS, DEFAULT_REPAIRS),
                ): selector.BooleanSelector(),
                vol.Required(
                    CONF_SCAN, default=opts.get(CONF_SCAN, DEFAULT_SCAN),
                ): _number(10, 300, 5, "s"),
                vol.Required(
                    CONF_LOG, default=opts.get(CONF_LOG, DEFAULT_LOG),
                ): selector.BooleanSelector(),
            }
        )
        return self.async_show_form(step_id="init", data_schema=schema, errors=errors)
