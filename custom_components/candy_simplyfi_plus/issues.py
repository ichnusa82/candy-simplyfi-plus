"""Avvisi nella sezione Riparazioni di Home Assistant: sale, brillantante, filtro, curalavastoviglie, pastiglie.

Un avviso compare quando la condizione si verifica e sparisce da solo quando si risolve
(sale o brillantante ricaricati, filtro pulito, nuove pastiglie). Quello del filtro si può
anche risolvere da Riparazioni, confermando di aver pulito il filtro.
"""
from __future__ import annotations

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import issue_registry as ir

from .const import APPLIANCE_NAMES, CONF_REPAIRS, DEFAULT_REPAIRS, DISHWASHER, DOMAIN, F_RINSE, F_SALT
from .state import is_online

# chiave dell'avviso -> si può risolvere da Riparazioni?
ISSUES = {
    "missing_salt": False,
    "missing_rinse": False,
    "filter_cleaning": True,
    "cleaner_due": True,
    "tablets_low": False,
}


def issue_id(entry_id: str, key: str) -> str:
    return f"{entry_id}_{key}"


@callback
def async_delete_all(hass: HomeAssistant, entry_id: str) -> None:
    for key in ISSUES:
        ir.async_delete_issue(hass, DOMAIN, issue_id(entry_id, key))


class IssueWatcher:
    """Tiene allineati gli avvisi in Riparazioni con lo stato della lavastoviglie."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, coordinator, tracker) -> None:
        self.hass = hass
        self.entry = entry
        self.coordinator = coordinator
        self.tracker = tracker
        self._shown: dict[str, dict] = {}  # avvisi mostrati -> segnaposto usati
        self._checked: set[str] = set()

    @callback
    def async_start(self) -> None:
        self.entry.async_on_unload(self.coordinator.async_add_listener(self.update))
        self.entry.async_on_unload(self.tracker.add_listener(self.update))
        self.update()

    @property
    def enabled(self) -> bool:
        return bool(self.entry.options.get(CONF_REPAIRS, DEFAULT_REPAIRS))

    @callback
    def update(self) -> None:
        if not self.enabled:
            if self._shown or not self._checked:
                async_delete_all(self.hass, self.entry.entry_id)
            self._shown.clear()
            self._checked.update(ISSUES)
            return

        data = self.coordinator.data or {}
        # sale e brillantante si leggono solo con la lavastoviglie accesa: da spenta l'avviso resta com'era
        if is_online(data):
            self._set("missing_salt", data.get(F_SALT) == "1")
            self._set("missing_rinse", data.get(F_RINSE) == "1")

        tr = self.tracker
        every = tr.filter_every
        washes = int(tr.filter.get("lavaggi") or 0)
        self._set("filter_cleaning", every > 0 and washes >= every, {"washes": str(washes)})

        cwashes = int(tr.cleaner.get("lavaggi") or 0)
        self._set("cleaner_due", tr.cleaner_due, {"washes": str(cwashes)})

        tablets = tr.tablets
        self._set("tablets_low", tr.tablets_low, {"tablets": str(tablets if tablets is not None else 0)})

    @callback
    def _set(self, key: str, active: bool, placeholders: dict | None = None) -> None:
        iid = issue_id(self.entry.entry_id, key)
        first = key not in self._checked
        self._checked.add(key)
        if not active:
            # cancella se era mostrato, oppure alla prima verifica (avvisi rimasti da prima del riavvio)
            if first or self._shown.pop(key, None) is not None:
                ir.async_delete_issue(self.hass, DOMAIN, iid)
            return
        ph = {"name": APPLIANCE_NAMES[DISHWASHER], **(placeholders or {})}
        if self._shown.get(key) == ph:
            return  # già mostrato con gli stessi dati
        self._shown[key] = ph
        ir.async_create_issue(
            self.hass,
            DOMAIN,
            iid,
            is_fixable=ISSUES[key],
            is_persistent=False,
            severity=ir.IssueSeverity.WARNING,
            translation_key=key,
            translation_placeholders=ph,
            data={"entry_id": self.entry.entry_id, "kind": key},
        )
