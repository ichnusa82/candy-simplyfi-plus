"""Diagnostica scaricabile (Impostazioni → Dispositivi e servizi → ⋮ → Scarica diagnostica)."""
from __future__ import annotations

import os
from collections import deque
from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.const import CONF_HOST
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from . import CandyConfigEntry
from .const import CONF_APPLIANCE, CONF_KEY, DISHWASHER, DOMAIN

TO_REDACT = {CONF_KEY, CONF_HOST, "unique_id", "title", "configuration_url"}

# ultime righe del registro CSV incluse nella diagnostica (circa una settimana di lavaggi)
LOG_TAIL_LINES = 5000


def _read_log_tail(path: str) -> dict[str, Any]:
    """Ultime righe del registro CSV (eseguito fuori dal ciclo di eventi)."""
    if not os.path.exists(path):
        return {"file": os.path.basename(path), "righe": []}
    with open(path, encoding="utf-8", errors="replace") as fh:
        header = fh.readline().rstrip("\n")
        tail = deque((line.rstrip("\n") for line in fh), maxlen=LOG_TAIL_LINES)
    return {
        "file": os.path.basename(path),
        "dimensione_kb": round(os.path.getsize(path) / 1024, 1),
        "intestazione": header,
        "righe": list(tail),
    }


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: CandyConfigEntry
) -> dict[str, Any]:
    coordinator = entry.runtime_data
    tracker = coordinator.tracker
    integration = await async_get_integration(hass, DOMAIN)
    registro = await hass.async_add_executor_job(_read_log_tail, coordinator.log_path)
    return {
        "versione": str(integration.version),
        "voce": async_redact_data(
            {"title": entry.title, "unique_id": entry.unique_id, "data": dict(entry.data)},
            TO_REDACT,
        ),
        "opzioni": dict(entry.options),
        "apparecchio": entry.data.get(CONF_APPLIANCE, DISHWASHER),
        "modo_lettura": coordinator.api.mode,
        "ultima_lettura_ok": coordinator.last_update_success,
        "intervallo_s": coordinator.update_interval.total_seconds() if coordinator.update_interval else None,
        "dati": dict(coordinator.data or {}),
        "cicli": tracker.data if tracker is not None else None,
        "registro": registro,
    }
