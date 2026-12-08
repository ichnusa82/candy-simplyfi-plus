"""Risoluzione degli avvisi da Riparazioni: "pulisci il filtro" e "pulizia con il curalavastoviglie"."""
from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant import data_entry_flow
from homeassistant.components.repairs import ConfirmRepairFlow, RepairsFlow
from homeassistant.core import HomeAssistant

from .const import APPLIANCE_NAMES, DISHWASHER


class MaintenanceDoneFlow(RepairsFlow):
    """Conferma la manutenzione fatta: azzera il contatore (come i pulsanti Filtro pulito / Curalavastoviglie fatto)."""

    def __init__(self, entry_id: str, kind: str) -> None:
        self.entry_id = entry_id
        self.kind = kind

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> data_entry_flow.FlowResult:
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> data_entry_flow.FlowResult:
        if user_input is not None:
            entry = self.hass.config_entries.async_get_entry(self.entry_id)
            coordinator = getattr(entry, "runtime_data", None) if entry else None
            tracker = getattr(coordinator, "tracker", None)
            if tracker is not None:
                if self.kind == "cleaner_due":
                    tracker.reset_cleaner()
                else:
                    tracker.reset_filter()
            return self.async_create_entry(data={})
        entry = self.hass.config_entries.async_get_entry(self.entry_id)
        tracker = getattr(getattr(entry, "runtime_data", None), "tracker", None) if entry else None
        washes = 0
        if tracker is not None:
            washes = (tracker.cleaner if self.kind == "cleaner_due" else tracker.filter).get("lavaggi") or 0
        return self.async_show_form(
            step_id="confirm", data_schema=vol.Schema({}),
            description_placeholders={"washes": str(washes), "name": APPLIANCE_NAMES[DISHWASHER]},
        )


async def async_create_fix_flow(
    hass: HomeAssistant, issue_id: str, data: dict[str, str | int | float | None] | None
) -> RepairsFlow:
    if data and data.get("kind") in ("filter_cleaning", "cleaner_due"):
        return MaintenanceDoneFlow(str(data["entry_id"]), str(data["kind"]))
    return ConfirmRepairFlow()
