"""Partenza ritardata per il prossimo avvio."""
from __future__ import annotations

from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import CandyConfigEntry
from .control import DelayNumber
from .tracker_entities import TabletsNumber


async def async_setup_entry(
    hass: HomeAssistant, entry: CandyConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    c = entry.runtime_data
    async_add_entities([DelayNumber(c), TabletsNumber(c, c.tracker)])
