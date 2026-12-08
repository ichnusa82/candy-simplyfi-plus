"""Candy Simply-Fi Plus - integrazione locale Candy simply-Fi per lavastoviglie."""
from __future__ import annotations

import logging
from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_HOST, Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .api import CandyApi
from .const import CONF_APPLIANCE, CONF_KEY, CONF_MODE, DISHWASHER, DOMAIN
from .issues import IssueWatcher, async_delete_all
from .coordinator import CandyCoordinator
from .cycle import CycleTracker

_LOGGER = logging.getLogger(__name__)

PLATFORMS = [
    Platform.SENSOR, Platform.BINARY_SENSOR, Platform.BUTTON,
    Platform.SELECT, Platform.SWITCH, Platform.NUMBER,
]

# altri apparecchi Candy (lavatrice, asciugatrice, forno...): solo sensori sperimentali
PLATFORMS_EXPERIMENTAL = [Platform.SENSOR]

CARD_FILE = Path(__file__).parent / "frontend" / "candy-simplyfi-plus-card.js"
CARD_URL = "/candy_simplyfi_plus/candy-simplyfi-plus-card.js"

type CandyConfigEntry = ConfigEntry[CandyCoordinator]


async def _async_register_card(hass: HomeAssistant) -> None:
    """Serve la card e la carica in tutte le dashboard (una sola volta)."""
    if hass.data.get(f"{DOMAIN}_card"):
        return
    hass.data[f"{DOMAIN}_card"] = True
    try:
        await hass.http.async_register_static_paths(
            [StaticPathConfig(CARD_URL, str(CARD_FILE), False)]
        )
    except RuntimeError:
        _LOGGER.debug("Percorso della card già registrato")
    # il ?v= cambia a ogni versione, così il browser non usa la copia vecchia
    version = int(CARD_FILE.stat().st_mtime)
    add_extra_js_url(hass, f"{CARD_URL}?v={version}")


def _platforms(entry: ConfigEntry) -> list[Platform]:
    if entry.data.get(CONF_APPLIANCE, DISHWASHER) == DISHWASHER:
        return PLATFORMS
    return PLATFORMS_EXPERIMENTAL


async def _async_reload(hass: HomeAssistant, entry: CandyConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_setup_entry(hass: HomeAssistant, entry: CandyConfigEntry) -> bool:
    await _async_register_card(hass)
    api = CandyApi(
        async_get_clientsession(hass),
        entry.data[CONF_HOST],
        entry.data.get(CONF_KEY),
        entry.data.get(CONF_MODE),
    )
    coordinator = CandyCoordinator(hass, entry, api)
    platforms = _platforms(entry)  # quelle caricate ora (servono anche per lo scaricamento)
    coordinator.platforms = platforms
    dishwasher = platforms is PLATFORMS
    tracker = None
    if dishwasher:
        tracker = CycleTracker(hass, entry, coordinator)
        await tracker.async_load()
        coordinator.tracker = tracker
    await coordinator.async_config_entry_first_refresh()
    if tracker is not None:
        tracker.async_start()

    # Salva la modalità di lettura, la chiave e il tipo di apparecchio rilevati
    # (il tipo cambia solo al prossimo riavvio/ricaricamento)
    updates = {}
    if api.mode and (entry.data.get(CONF_MODE) != api.mode or entry.data.get(CONF_KEY) != api.key):
        updates.update({CONF_MODE: api.mode, CONF_KEY: api.key})
    if api.appliance not in (None, "unknown") and api.appliance != entry.data.get(CONF_APPLIANCE, DISHWASHER):
        updates[CONF_APPLIANCE] = api.appliance
        _LOGGER.warning(
            "Candy Simply-Fi Plus %s: l'apparecchio è di tipo '%s', ricaricare l'integrazione",
            entry.data[CONF_HOST], api.appliance,
        )
    if updates:
        hass.config_entries.async_update_entry(entry, data={**entry.data, **updates})
    entry.runtime_data = coordinator

    await hass.config_entries.async_forward_entry_setups(entry, platforms)
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    if tracker is not None:
        IssueWatcher(hass, entry, coordinator, tracker).async_start()

    return True


async def async_remove_entry(hass: HomeAssistant, entry: CandyConfigEntry) -> None:
    """Integrazione eliminata: toglie anche i suoi avvisi da Riparazioni."""
    async_delete_all(hass, entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: CandyConfigEntry) -> bool:
    unloaded = await hass.config_entries.async_unload_platforms(entry, entry.runtime_data.platforms)
    if unloaded and entry.runtime_data.tracker is not None:
        await entry.runtime_data.tracker.async_stop()
    return unloaded
