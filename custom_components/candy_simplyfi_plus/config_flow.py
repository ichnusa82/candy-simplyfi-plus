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
from .crypto import find_key, parse_json
from .const import (
    CONF_FILTER_EVERY, CONF_KEY, CONF_LOG, CONF_MODE, CONF_POWER, CONF_POWER_THRESHOLD,
    CONF_PRICE, CONF_PRICE_ENTITY, CONF_SCAN, DEFAULT_FILTER_EVERY, DEFAULT_LOG,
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
    _LOGGER.info("Candy Simply-Fi Plus %s: modo=%s campi=%s", host, mode, list(status))
    return {CONF_HOST: host, CONF_KEY: key, CONF_MODE: mode}, {}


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


def _looks_like_candy(text: str) -> bool:
    """True se la risposta a http-read.json sembra quella di un modulo Candy simply-Fi."""
    text = text.strip().rstrip("\x00").strip()
    data = parse_json(text)
    if data is not None:
        return bool(data) and set(data) != {"response"}
    if len(text) >= 40 and len(text) % 2 == 0 and all(c in "0123456789abcdefABCDEF" for c in text):
        return find_key(text) is not None
    return False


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


async def _async_scan(hass) -> list[str]:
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

    async def probe(host: str) -> str | None:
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
                ok = status == 200 and _looks_like_candy(text)
                _LOGGER.info(
                    "Candy Simply-Fi Plus: %s -> HTTP %s, %d caratteri, %s",
                    host, status, len(text), "Candy" if ok else "non è una Candy",
                )
                return host if ok else None
        return None

    found = [h for h in await asyncio.gather(*(probe(h) for h in open_hosts)) if h]
    found.sort(key=lambda h: ipaddress.ip_address(h))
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

    _found: list[str]

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Primo passo: cercare la lavastoviglie nella rete o inserire l'IP a mano."""
        return self.async_show_menu(step_id="user", menu_options=["scan", "manual"])

    async def async_step_scan(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Cerca nella rete locale le lavastoviglie Candy accese."""
        configured = {e.unique_id for e in self._async_current_entries(include_ignore=False)}
        self._found = [h for h in await _async_scan(self.hass) if h not in configured]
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
                return self.async_create_entry(title=_title(host), data=data)

        schema = vol.Schema(
            {
                vol.Required(CONF_HOST, default=self._found[0]): selector.SelectSelector(
                    selector.SelectSelectorConfig(
                        options=self._found, mode=selector.SelectSelectorMode.LIST,
                    )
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
                return self.async_create_entry(title=_title(host), data=data)

        schema = vol.Schema(
            {
                vol.Required(CONF_HOST, default=(user_input or {}).get(CONF_HOST, "")): str,
                vol.Optional(CONF_KEY, default=(user_input or {}).get(CONF_KEY, "")): _PASSWORD,
            }
        )
        return self.async_show_form(step_id="manual", data_schema=schema, errors=errors)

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
                    CONF_SCAN, default=opts.get(CONF_SCAN, DEFAULT_SCAN),
                ): _number(10, 300, 5, "s"),
                vol.Required(
                    CONF_LOG, default=opts.get(CONF_LOG, DEFAULT_LOG),
                ): selector.BooleanSelector(),
            }
        )
        return self.async_show_form(step_id="init", data_schema=schema, errors=errors)
