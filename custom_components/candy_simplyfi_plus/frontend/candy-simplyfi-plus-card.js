/*
 * Candy Simply-Fi Plus Card – card per la lavastoviglie Candy (integrazione candy_simplyfi_plus)
 * Caricata automaticamente dall'integrazione: type: custom:candy-simplyfi-plus-card
 */

const CARD_VERSION = "2.9.3";

// escape HTML: ogni valore dinamico (stati, attributi, configurazione) passa da qui
// prima di finire nel markup, così non viene mai interpretato come HTML
const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);

// colori dalla configurazione: finiscono dentro <style>, quindi niente caratteri che chiudono la regola o il tag
const cssColor = (v, fallback) =>
  (typeof v === "string" && /^[#\w\s(),.%+\-]+$/.test(v) ? v : fallback);

// minuti indicati dalla lavastoviglie (misurati sul CDIMN 4D622PBE); con lo Smart Door
// alcuni programmi durano di più (Intensivo +18, Universale +21, Notte +15; Delicato stimato)
const SD_EXTRA = { P2: 18, P5: 21, P17: 15, P9: 20 };
const NO_SMART_DOOR = ["P19", "P20", "P12"];

const PROGRAMS = [
  { code: "P8", key: "eco", min: 230, name: "Eco", en: "Eco", icon: "mdi:leaf" },
  { code: "P16", key: "auto", min: 135, name: "Auto", en: "Auto", icon: "mdi:refresh-auto" },
  { code: "P2", key: "intensive", min: 130, name: "Intensivo", en: "Intensive", icon: "mdi:pot-steam" },
  { code: "P5", key: "universal", min: 120, name: "Universale", en: "Universal", icon: "mdi:silverware-fork-knife" },
  { code: "P17", key: "night", min: 240, name: "Notte", en: "Night", icon: "mdi:weather-night" },
  { code: "P9", key: "delicate", min: 85, name: "Delicato", en: "Delicate", icon: "mdi:glass-wine" },
  { code: "P19", key: "zoom", min: 39, name: "Zoom", en: "Zoom", icon: "mdi:lightning-bolt" },
  { code: "P20", key: "rapid", min: 24, name: "Rapido", en: "Rapid", icon: "mdi:run-fast" },
  { code: "P12", key: "prewash", min: 5, name: "Prelavaggio", en: "Pre-wash", icon: "mdi:water-outline" },
];

const STATES = {
  off: { label: "Spenta", en: "Off", icon: "mdi:power", kind: "off" },
  reset: { label: "Annullato", en: "Cancelled", icon: "mdi:restore", kind: "idle" },
  idle: { label: "In attesa", en: "Idle", icon: "mdi:dishwasher", kind: "idle" },
  ready: { label: "Pronta", en: "Ready", icon: "mdi:dishwasher", kind: "idle" },
  delayed: { label: "Partenza programmata", en: "Delayed start", icon: "mdi:timer-sand", kind: "delayed" },
  running: { label: "In lavaggio", en: "Washing", icon: "mdi:dishwasher", kind: "running" },
  prewash: { label: "Prelavaggio", en: "Pre-wash", icon: "mdi:water-outline", kind: "running" },
  wash: { label: "Lavaggio", en: "Wash", icon: "mdi:dishwasher", kind: "running" },
  rinse: { label: "Risciacquo", en: "Rinse", icon: "mdi:water-sync", kind: "running" },
  drying: { label: "Asciugatura", en: "Drying", icon: "mdi:weather-sunny", kind: "running" },
  paused: { label: "In pausa", en: "Paused", icon: "mdi:pause-circle", kind: "running" },
  finished: { label: "Terminato", en: "Finished", icon: "mdi:check-circle", kind: "finished" },
  unknown: { label: "Sconosciuto", en: "Unknown", icon: "mdi:help-circle-outline", kind: "idle" },
  unavailable: { label: "Non disponibile", en: "Unavailable", icon: "mdi:lan-disconnect", kind: "off" },
};

// translation_key delle entità di Candy Simply-Fi Plus
const KEYS = {
  sensor: ["stato", "programma", "tempo_residuo", "fine_ciclo", "partenza_alle",
           "avanzamento", "errore", "potenza", "energia_ciclo", "costo_ciclo",
           "lavaggi_filtro", "lavaggi_curalavastoviglie", "dati_grezzi"],
  binary_sensor: ["porta", "in_funzione", "manca_sale", "manca_brillantante",
                  "tabs", "smart_door", "in_consumo", "pulizia_filtro", "controllo_remoto",
                  "pastiglie_in_esaurimento", "pulizia_curalavastoviglie"],
  select: ["programma_avvio"],
  number: ["ritardo_avvio", "pastiglie_rimaste"],
  switch: ["avvio_tabs", "avvio_smart_door"],
  button: ["avvia", "ferma", "avvia_pulizia"],
};

// testi della card: italiano e inglese (scelti dalla lingua di Home Assistant)
const TEXT = {
  it: {
    name: "Lavastoviglie", not_found: "Nessuna entità di <b>Candy Simply-Fi Plus</b> trovata. Controlla che l'integrazione sia installata.",
    starts: "Parte alle", ends: "Fine alle", remaining: "Residuo", state: "Stato", ready_out: "Pronte da togliere",
    duration: "Durata", door: "Porta aperta", salt: "Manca sale", rinse: "Manca brillantante", consuming: "In consumo",
    kwh_done: "nel ciclo", kwh_now: "finora", filter: "Pulire il filtro", washes: "lavaggi", error: "Errore",
    tablets: "pastiglie", tablets_low: "Pastiglie in esaurimento", tablets_out: "Pastiglie finite",
    cleaner: "Pulizia con curalavastoviglie",
    cure_title: "Pulizia con curalavastoviglie", cure_due: "{n} lavaggi dall'ultima", cure_hint: "a vuoto, senza TABS", cure_btn: "Avvia pulizia", cure_run: "Curalavastoviglie",
    confirm_cure: "Avviare la pulizia con il curalavastoviglie (Intensivo 75 °C, a vuoto)? Metti il prodotto e lascia la lavastoviglie vuota.",
    remote: "Controllo remoto", start: "Avvia", stop: "Ferma", start_in: "tra", delay: "Ritardo", now: "subito",
    confirm_start: "Avviare {p} sulla lavastoviglie?", confirm_stop: "Annullare il programma in corso?",
    pick: "Tocca un programma per sceglierlo",
    ed_name: "Nome", ed_programs: "Mostra programmi", ed_dishwasher: "Mostra il disegno della lavastoviglie",
    ed_power: "Sensore di potenza (facoltativo, sostituisce quello dell'integrazione)",
    ed_christmas: "Tema di Natale", xm_auto: "Automatico (1 dicembre – 6 gennaio)", xm_on: "Sempre attivo", xm_off: "Disattivato",
    card_name: "Candy Simply-Fi Plus – Lavastoviglie",
    card_desc: "Stato, programma, avanzamento e consumi della lavastoviglie Candy",
  },
  en: {
    name: "Dishwasher", not_found: "No <b>Candy Simply-Fi Plus</b> entities found. Check that the integration is installed.",
    starts: "Starts at", ends: "Ends at", remaining: "Remaining", state: "State", ready_out: "Ready to unload",
    duration: "Duration", door: "Door open", salt: "Salt missing", rinse: "Rinse aid missing", consuming: "Consuming",
    kwh_done: "this cycle", kwh_now: "so far", filter: "Clean the filter", washes: "washes", error: "Error",
    tablets: "tablets", tablets_low: "Tablets running low", tablets_out: "Out of tablets",
    cleaner: "Run the dishwasher cleaner",
    cure_title: "Dishwasher cleaner run", cure_due: "{n} washes since the last one", cure_hint: "empty, no TABS", cure_btn: "Start cleaning", cure_run: "Machine cleaner",
    confirm_cure: "Start the dishwasher cleaner run (Intensive 75 °C, empty)? Add the product and leave the dishwasher empty.",
    remote: "Remote control", start: "Start", stop: "Stop", start_in: "in", delay: "Delay", now: "now",
    confirm_start: "Start {p} on the dishwasher?", confirm_stop: "Cancel the running program?",
    pick: "Tap a program to choose it",
    ed_name: "Name", ed_programs: "Show programs", ed_dishwasher: "Show the dishwasher drawing",
    ed_power: "Power sensor (optional, replaces the integration's one)",
    ed_christmas: "Christmas theme", xm_auto: "Automatic (1 December – 6 January)", xm_on: "Always on", xm_off: "Off",
    card_name: "Candy Simply-Fi Plus – Dishwasher",
    card_desc: "State, program, progress and energy of the Candy dishwasher",
  },
};
const langOf = (hass) => {
  const l = (hass && ((hass.locale && hass.locale.language) || hass.language))
    || document.documentElement.lang || "it";
  return String(l).toLowerCase().startsWith("it") ? "it" : "en";
};

const DEFAULT_COLORS = {
  active: "#2E7DD7",
  running: "#52dca5",
  scheduled: "#FFB300",
  finished: "#43a047",
  error: "var(--error-color, #db4437)",
};

class CandySimplyFiPlusCard extends HTMLElement {
  static getStubConfig() {
    return {};
  }

  static getConfigElement() {
    return document.createElement("candy-simplyfi-plus-card-editor");
  }

  setConfig(config) {
    this._config = { show_programs: true, ...config };
    const custom = config.colors || {};
    this._colors = Object.fromEntries(Object.entries(DEFAULT_COLORS)
      .map(([k, def]) => [k, cssColor(custom[k], def)]));
    this._sig = null;
    if (!this._uid) this._uid = Math.random().toString(36).slice(2, 8);
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._discover();
    const sig = this._signature();
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  /* ---------- trova le entità ---------- */
  _discover() {
    const hass = this._hass;
    const cfg = this._config || {};
    const found = {};
    const reg = hass.entities || {};
    let device = cfg.device;
    // dispositivo: quello indicato, oppure la prima lavastoviglie di candy_simplyfi_plus
    // (gli apparecchi sperimentali, es. lavatrici, non hanno il sensore "stato")
    if (!device) {
      const first = Object.values(reg).find((e) => e.platform === "candy_simplyfi_plus" && e.device_id
        && e.translation_key === "stato");
      device = first ? first.device_id : null;
    }
    for (const e of Object.values(reg)) {
      if (e.platform !== "candy_simplyfi_plus" || (device && e.device_id !== device)) continue;
      const domain = e.entity_id.split(".")[0];
      if (e.translation_key && (KEYS[domain] || []).includes(e.translation_key)) {
        found[e.translation_key] = e.entity_id;
      }
    }
    // ripiego: nomi standard in italiano
    const fallback = (dom, key, suffix) => {
      if (!found[key] && hass.states[`${dom}.lavastoviglie_candy_${suffix}`]) {
        found[key] = `${dom}.lavastoviglie_candy_${suffix}`;
      }
    };
    fallback("sensor", "stato", "stato");
    fallback("sensor", "programma", "programma");
    fallback("sensor", "tempo_residuo", "tempo_residuo");
    fallback("sensor", "fine_ciclo", "fine_ciclo");
    fallback("sensor", "partenza_alle", "partenza_alle");
    fallback("sensor", "avanzamento", "avanzamento");
    fallback("sensor", "errore", "codice_errore");
    fallback("sensor", "potenza", "potenza");
    fallback("sensor", "energia_ciclo", "energia_ciclo");
    fallback("sensor", "costo_ciclo", "costo_ciclo");
    fallback("sensor", "lavaggi_filtro", "lavaggi_dalla_pulizia_filtro");
    fallback("binary_sensor", "pulizia_filtro", "pulizia_filtro_consigliata");
    fallback("binary_sensor", "porta", "porta");
    fallback("binary_sensor", "in_funzione", "in_funzione");
    fallback("binary_sensor", "manca_sale", "manca_sale");
    fallback("binary_sensor", "manca_brillantante", "manca_brillantante");
    fallback("binary_sensor", "tabs", "opzione_tabs");
    fallback("binary_sensor", "smart_door", "opzione_smart_door");
    fallback("binary_sensor", "in_consumo", "in_consumo");
    // sensore di potenza scelto a mano nella card
    if (cfg.power_entity) found.potenza = cfg.power_entity;
    this._ent = found;
  }

  _fmt(stateObj) {
    // stato tradotto nella lingua di Home Assistant
    try {
      if (this._hass.formatEntityState) return this._hass.formatEntityState(stateObj);
    } catch (e) { /* versioni vecchie */ }
    return stateObj.state;
  }

  _st(key) {
    const id = this._ent && this._ent[key];
    return id ? this._hass.states[id] : undefined;
  }

  _signature() {
    if (!this._ent) return "";
    return Object.values(this._ent)
      .map((id) => {
        const s = this._hass.states[id];
        return s ? `${id}=${s.state}|${s.last_updated}` : id;
      })
      .join(";");
  }

  /* ---------- lavastoviglie stilizzata ---------- */
  _dishwasher(kind, doorOpen, rem, startAt, phase, empty = false, xmas = false) {
    // display: tempo residuo durante il lavaggio, "End" a fine ciclo, ora di partenza se programmata
    const disp = kind === "running" ? (rem === null ? "--" : (rem >= 60
      ? `${Math.floor(rem / 60)}:${String(Math.round(rem) % 60).padStart(2, "0")}` : `${Math.round(rem)}'`))
      : kind === "finished" ? "End" : kind === "delayed" ? (startAt || "--:--").replace(/\s*[AP]\.?\s?M\.?$/i, "") : "";
    const u = this._uid; // id unici: più card nella stessa pagina
    const defs = `<defs>
        <linearGradient id="st${u}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" class="s-steel-a"/><stop offset=".45" class="s-steel-b"/><stop offset="1" class="s-steel-a"/>
        </linearGradient>
        <linearGradient id="tub${u}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" class="s-tub-a"/><stop offset=".5" class="s-tub-b"/><stop offset="1" class="s-tub-a"/>
        </linearGradient>
        <linearGradient id="pl${u}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#cfd6de"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#c3cbd4"/>
        </linearGradient>
        <linearGradient id="gl${u}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".35" stop-color="#fff" stop-opacity=".04"/>
          <stop offset=".5" stop-color="#fff" stop-opacity=".14"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="warm${u}" cx=".5" cy=".75" r=".7">
          <stop offset="0" stop-color="#ff9800" stop-opacity=".45"/><stop offset="1" stop-color="#ff9800" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="win${u}"><rect x="13" y="40" width="74" height="66" rx="6"/></clipPath>
      </defs>`;
    // pannello comandi con display, led e tasti
    const panel = `
      <rect x="6" y="6" width="88" height="21" rx="6" class="dw-panel"/>
      ${[13, 20, 27].map((x) => `<circle cx="${x}" cy="16.5" r="1.9" class="dw-btn"/>`).join("")}
      <circle cx="38" cy="16.5" r="2.3" class="dw-led ${kind === "running" ? "blink" : kind === "delayed" ? "blink slow" : ""}"/>
      <rect x="55" y="10" width="34" height="13" rx="3" class="dw-screen"/>
      <text x="72" y="19.6" class="dw-text">${esc(disp)}</text>`;
    const cabinet = `<rect x="3" y="3" width="94" height="118" rx="10" class="dw-body"/>`;
    const plinth = `<rect x="10" y="114" width="80" height="4" rx="2" class="dw-plinth"/>`;
    const handle = `<rect x="32" y="31.5" width="36" height="3.6" rx="1.8" class="dw-handle"/>`;
    // Natale: neve sul piano e cappello di Babbo Natale (disegnati per ultimi, sopra a tutto)
    const hat = !xmas ? "" : `
      <path d="M5 6 Q3 0.6 9 0.6 H91 Q97 0.6 95 6 q-3 2.6 -6 0.4 q-3.5 3.4 -8 0.6 q-4 2.8 -8.5 -0.2 q-4 3.6 -9 0.4
               q-4.5 2.6 -9 -0.4 q-4 3.2 -9 0.2 q-4.5 2.8 -9 -0.2 q-4 3.4 -8.5 0.4 q-4 2.4 -8 -0.6 q-3 2.6 -6.5 0.2 Z" class="x-snow"/>
      <g class="x-hat" transform="rotate(-14 22 4)">
        <path d="M8 4 C9 -9 20 -19 38 -17 C33 -13 30 -6 32 4 Z" class="x-hat-red"/>
        <path d="M30 -16 C33 -17 37 -16 39 -14" class="x-hat-fold"/>
        <rect x="5" y="0.5" width="30" height="7" rx="3.5" class="x-fur"/>
        <circle cx="39.5" cy="-15.5" r="4.4" class="x-fur"/>
      </g>`;
    // contenuto dei cestelli (y0 = altezza del cestello superiore, y1 = inferiore)
    const racks = (y0, y1) => {
      const tines = (y) => Array.from({ length: 12 }, (_, i) => 18 + i * 6)
        .map((x) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y - 4}" class="dw-tine"/>`).join("");
      const cups = [20, 32].map((x) => `<path d="M${x - 5} ${y0} h10 l-1.6 -11 h-6.8 z" class="dw-cup"/>`).join("");
      const glasses = [46, 56].map((x) =>
        `<path d="M${x - 4.5} ${y0} q0 -9 4.5 -10 q4.5 1 4.5 10 z M${x} ${y0 - 10} v-5 M${x - 3.5} ${y0 - 15} h7" class="dw-glassware"/>`).join("");
      const bowls = [72].map((x) => `<path d="M${x - 9} ${y0} q9 -13 18 0 z" class="dw-cup"/>`).join("");
      const plates = [19, 26, 33, 40, 47, 54].map((x, i) =>
        `<rect x="${x - 2.6}" y="${y1 - 20 + (i % 2) * 3}" width="5.2" height="${20 - (i % 2) * 3}" rx="2.6" class="dw-plate" fill="url(#pl${u})"/>`).join("");
      const basket = `<rect x="64" y="${y1 - 15}" width="18" height="15" rx="2" class="dw-basket"/>
        ${[67.5, 72, 76.5, 80].map((x, i) => `<line x1="${x}" y1="${y1 - 15}" x2="${x + (i % 2 ? 1 : -1)}" y2="${y1 - 22 - (i % 2) * 2}" class="dw-cutlery"/>`).join("")}
        <line x1="64" y1="${y1 - 9}" x2="82" y2="${y1 - 9}" class="dw-tine"/>`;
      if (empty) return `<line x1="15" y1="${y0}" x2="85" y2="${y0}" class="dw-rack"/>${tines(y0)}
              <line x1="15" y1="${y1}" x2="85" y2="${y1}" class="dw-rack"/>${tines(y1)}`;
      return `${cups}${glasses}${bowls}<line x1="15" y1="${y0}" x2="85" y2="${y0}" class="dw-rack"/>${tines(y0)}
              ${plates}${basket}<line x1="15" y1="${y1}" x2="85" y2="${y1}" class="dw-rack"/>${tines(y1)}`;
    };

    if (doorOpen) {
      // porta abbassata: si vedono vasca e cestelli
      return `<svg viewBox="-4 0 108 128" class="dw" aria-hidden="true">${defs}
        ${cabinet}
        <rect x="8" y="29" width="84" height="80" rx="4" fill="url(#tub${u})" class="dw-tub"/>
        ${racks(62, 104)}
        ${panel}
        <path d="M6 109 H94 L102 126 H-2 Z" fill="url(#st${u})" class="dw-door"/>
        <path d="M14 111 H86 L91 121 H9 Z" class="dw-door-in"/>
        ${hat}
      </svg>`;
    }
    if (kind === "running") {
      const drying = phase === "drying";
      const paused = phase === "paused";
      let fx;
      if (drying) {
        // asciugatura: bagliore caldo e vapore che sale
        fx = `<rect x="13" y="40" width="74" height="66" fill="url(#warm${u})" class="dw-warm"/>`
          + [[22, 0], [34, 1.1], [46, 0.4], [58, 1.7], [70, 0.8], [80, 2.2], [28, 2.6], [64, 2.9]]
            .map(([x, d]) => `<path d="M${x} 104 q3.5 -5 0 -10 q-3.5 -5 0 -10" class="dw-air" style="animation-delay:${d}s"/>`).join("");
      } else {
        // lavaggio / risciacquo: braccio che gira, getti d'acqua, bolle e gocce sul vetro
        const jets = [[22, -9], [32, -5], [42, -2], [58, 2], [68, 5], [78, 9]]
          .map(([x, dx], i) => `<line x1="${x}" y1="71" x2="${x + dx}" y2="58" class="dw-jet" style="animation-delay:${(i % 3) * 0.18}s"/>`
            + `<line x1="${x}" y1="74" x2="${x - dx * 0.6}" y2="83" class="dw-jet" style="animation-delay:${((i + 1) % 3) * 0.18}s"/>`).join("");
        const bubbles = [[18, 0], [27, 1.3], [36, 0.6], [45, 2.0], [54, 0.3], [63, 1.6], [72, 2.6], [81, 0.9], [40, 2.9], [68, 1.1]]
          .map(([x, d]) => `<circle cx="${x}" cy="104" r="${1.5 + (x % 3) * 0.6}" class="dw-bubble" style="animation-delay:${d}s"/>`).join("");
        const drips = [[20, 0], [37, 1.4], [61, 0.7], [79, 2.1]]
          .map(([x, d]) => `<path d="M${x} 44 q1.3 2.2 0 3.4 q-1.3 -1.2 0 -3.4 z" class="dw-drip" style="animation-delay:${d}s"/>`).join("");
        fx = `${jets}<g class="dw-arm"><rect x="20" y="71" width="60" height="3" rx="1.5" class="dw-armbar"/></g>
              <circle cx="50" cy="72.5" r="2.8" class="dw-hub"/>${bubbles}${drips}`;
      }
      return `<svg viewBox="-4 0 108 128" class="dw ${paused ? "paused" : ""}" aria-hidden="true">${defs}
        ${cabinet}
        <rect x="6" y="29" width="88" height="83" rx="5" fill="url(#st${u})" class="dw-front"/>
        <rect x="13" y="40" width="74" height="66" rx="6" fill="url(#tub${u})" class="dw-tub"/>
        <g clip-path="url(#win${u})">${racks(64, 104)}${fx}</g>
        <rect x="13" y="40" width="74" height="66" rx="6" fill="url(#gl${u})" class="dw-window ${drying ? "warm" : ""}"/>
        ${panel}${handle}${plinth}${hat}
      </svg>`;
    }
    // porta chiusa: pronta, programmata, terminata, spenta
    const sparkle = (x, y, s, d) =>
      `<path d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z" class="dw-spark" style="animation-delay:${d}s"/>`;
    const extra = kind === "finished"
      ? sparkle(30, 60, 8, 0) + sparkle(68, 82, 6, 0.7) + sparkle(44, 96, 4.5, 1.3) + sparkle(76, 50, 4, 1.9)
      : "";
    return `<svg viewBox="-4 0 108 128" class="dw ${kind === "off" ? "off" : ""}" aria-hidden="true">${defs}
      ${cabinet}
      <rect x="6" y="29" width="88" height="83" rx="5" fill="url(#st${u})" class="dw-front"/>
      <rect x="6" y="29" width="88" height="83" rx="5" class="dw-tint"/>
      <path d="M20 40 L34 40 L18 104 L6 104 Z" class="dw-shine"/>
      ${panel}${handle}${plinth}${extra}${hat}
    </svg>`;
  }

  /* ---------- formattazione ---------- */
  _hm(min) {
    if (min === null || min === undefined || isNaN(min)) return "--";
    const m = Math.max(0, Math.round(min));
    return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} h` : `${m} min`;
  }

  _time(st) {
    if (!st || ["unknown", "unavailable", ""].includes(st.state)) return null;
    const d = new Date(st.state);
    if (isNaN(d)) return null;
    const lang = (this._hass.locale && this._hass.locale.language) || "it";
    return d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
  }

  _num(st) {
    if (!st) return null;
    const n = parseFloat(st.state);
    return isNaN(n) ? null : n;
  }

  _watts(st) {
    if (!st) return null;
    let n = parseFloat(st.state);
    if (isNaN(n)) return null;
    const u = (st.attributes.unit_of_measurement || "W").trim();
    if (u === "kW") n *= 1000;
    return n;
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId };
    this.dispatchEvent(ev);
  }

  /* ---------- disegno ---------- */
  _render() {
    if (!this.shadowRoot || !this._hass || !this._config) return;
    const c = this._colors;
    const stato = this._st("stato");

    const L = langOf(this._hass);
    const T = TEXT[L];
    const lbl = (o) => (L === "en" && o.en ? o.en : o.label);
    if (!stato) {
      this.shadowRoot.innerHTML = `
        <ha-card><div style="padding:16px">
          ${T.not_found}
        </div></ha-card>`;
      return;
    }

    const key = stato.state;
    const info = STATES[key] || { label: key, icon: "mdi:dishwasher", kind: "idle" };
    const running = this._st("in_funzione")?.state === "on" || info.kind === "running";
    const kind = running ? "running" : info.kind;

    const err = this._st("errore");
    const errCode = err?.attributes?.codice;
    const hasError = errCode && errCode !== "E0";

    const accent = hasError ? c.error
      : kind === "running" ? c.running
      : kind === "delayed" ? c.scheduled
      : kind === "finished" ? c.finished
      : kind === "off" ? "var(--disabled-text-color, #9e9e9e)"
      : c.active;

    const prog = this._st("programma");
    const progCode = prog?.attributes?.codice;
    // il sensore restituisce una chiave (es. "intensive"): nome tradotto da Home Assistant
    let progName = null;
    if (prog && !["unknown", "unavailable", "none"].includes(prog.state)) {
      const p = PROGRAMS.find((x) => x.code === progCode);
      progName = p ? (L === "en" ? p.en : p.name) : this._fmt(prog);
    }
    const progTemp = prog?.attributes?.temperatura;

    const rem = this._num(this._st("tempo_residuo"));
    const fine = this._time(this._st("fine_ciclo"));
    const parte = this._time(this._st("partenza_alle"));
    let pct = this._num(this._st("avanzamento"));
    if (kind === "finished") pct = 100;

    const pw = this._watts(this._st("potenza"));
    const consuming = this._st("in_consumo")?.state === "on";

    /* riga principale: fase + orario */
    // testi dinamici già passati da esc(): codice errore, stato, programma, temperatura, nome
    const errText = esc(err ? this._fmt(err) : `${T.error} ${errCode}`);
    let phaseLabel = hasError ? errText : esc(lbl(info));
    const progHtml = progName ? esc(progName) : "";
    const tempHtml = progTemp && progTemp !== "-" ? ` ${esc(progTemp)}°C` : "";
    const nameHtml = esc(this._config.name || T.name);
    let phaseIcon = hasError ? "mdi:alert-circle" : info.icon;
    let right = "";
    if (kind === "off") {
      right = "";
    } else if (kind === "delayed") {
      right = `<div class="time"><span class="cap">${T.starts}</span><b>${esc(parte || "--:--")}</b></div>
               <div class="time"><span class="cap">${T.ends}</span><b>${esc(fine || "--:--")}</b></div>`;
    } else if (kind === "running") {
      right = `<div class="time"><span class="cap">${T.remaining}</span><b>${this._hm(rem)}</b></div>
               <div class="time"><span class="cap">${T.ends}</span><b>${esc(fine || "--:--")}</b></div>`;
    } else if (kind === "finished") {
      right = `<div class="time"><span class="cap">${T.state}</span><b>${T.ready_out}</b></div>`;
    } else if (rem !== null) {
      right = `<div class="time"><span class="cap">${T.duration}</span><b>${this._hm(rem)}</b></div>`;
    }

    /* comandi a distanza (solo con il controllo remoto attivo sul pannello) */
    const remote = this._st("controllo_remoto")?.state === "on";
    const nextKey = this._st("programma_avvio")?.state;
    const canStart = remote && this._st("avvia") && !["running", "delayed"].includes(kind) && kind !== "off";
    const canStop = remote && this._st("ferma") && ["running", "delayed"].includes(kind);
    const nextProg = PROGRAMS.find((p) => p.key === nextKey);

    // con il controllo remoto attivo, durata e fine si riferiscono al programma scelto per l'avvio
    if (canStart && nextProg) {
      const sdNext = this._st("avvio_smart_door")?.state === "on" && !NO_SMART_DOOR.includes(nextProg.code);
      const sdNow = this._st("smart_door")?.state === "on";
      const exact = nextProg.code === progCode && sdNext === sdNow && rem;
      const est = exact ? rem : nextProg.min + (sdNext ? (SD_EXTRA[nextProg.code] || 0) : 0);
      const delayH = this._num(this._st("ritardo_avvio")) || 0;
      const end = new Date(Date.now() + (delayH * 60 + est) * 60000);
      const endTxt = end.toLocaleTimeString(this._hass.locale?.language || L, { hour: "2-digit", minute: "2-digit" });
      const approx = exact ? "" : "~";
      right = `<div class="time"><span class="cap">${T.duration}</span><b>${approx}${esc(this._hm(est))}</b></div>
               <div class="time"><span class="cap">${T.ends}</span><b>${approx}${esc(endTxt)}</b></div>`;
    }

    /* striscia programmi */
    let programs = "";
    if (this._config.show_programs !== false && kind !== "off") {
      programs = `<div class="programs">` + PROGRAMS.map((p) => {
        const on = p.code === progCode;
        const pn = L === "en" ? p.en : p.name;
        const next = canStart && p.key === nextKey && !on;
        return `<div class="prog ${on ? "sel" : ""} ${next ? "next" : ""} ${canStart ? "pick" : ""}"
                     title="${pn}" ${canStart ? `data-key="${p.key}"` : ""}>
                  <ha-icon icon="${p.icon}"></ha-icon><span>${pn}</span>
                </div>`;
      }).join("") + `</div>`;
    }

    /* barra di avanzamento */
    const showBar = kind === "running" || kind === "finished";
    const bar = showBar ? `
      <div class="barrow"><div class="bar"><div class="fill ${kind === "running" ? "sweep" : ""}"
           style="width:${pct === null ? 0 : pct}%"></div></div><span>${pct === null ? "" : pct + "%"}</span></div>` : "";

    /* etichette */
    const chips = [];
    const chip = (icon, text, color) =>
      `<span class="chip" style="--chip:${color}"><ha-icon icon="${icon}"></ha-icon>${esc(text)}</span>`;
    if (kind !== "off") {
      if (this._st("porta")?.state === "on") chips.push(chip("mdi:door-open", T.door, c.scheduled));
      if (this._st("manca_sale")?.state === "on") chips.push(chip("mdi:shaker-outline", T.salt, c.error));
      if (this._st("manca_brillantante")?.state === "on") chips.push(chip("mdi:water-alert", T.rinse, c.error));
      if (!canStart && this._st("tabs")?.state === "on") chips.push(chip("mdi:pill", "TABS", "var(--secondary-text-color)"));
      if (!canStart && this._st("smart_door")?.state === "on") chips.push(chip("mdi:door-sliding-open", "Smart Door", "var(--secondary-text-color)"));
    }
    if (consuming) chips.push(chip("mdi:flash", T.consuming, c.running));
    const lang = (this._hass.locale && this._hass.locale.language) || "it";
    const kwh = this._num(this._st("energia_ciclo"));
    if (kwh !== null && (kind === "running" || kind === "finished")) {
      const txt = kwh.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      let label = `${txt} kWh ${kind === "finished" ? T.kwh_done : T.kwh_now}`;
      const costSt = this._st("costo_ciclo");
      const cost = this._num(costSt);
      if (cost !== null) {
        const cur = costSt.attributes.unit_of_measurement || "EUR";
        let money;
        try {
          money = cost.toLocaleString(lang, { style: "currency", currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2 });
        } catch (e) {
          money = `${cost.toFixed(2)} ${cur}`;
        }
        label += ` · ${money}`;
      }
      chips.push(chip("mdi:lightning-bolt-circle", label, "var(--secondary-text-color)"));
    }
    if (this._st("pulizia_filtro")?.state === "on") {
      const n = this._num(this._st("lavaggi_filtro"));
      chips.push(chip("mdi:air-filter", n !== null ? `${T.filter} (${n} ${T.washes})` : T.filter, c.scheduled));
    }
    const cureRun = !!this._st("lavaggi_curalavastoviglie")?.attributes?.in_corso && kind === "running";
    if (this._st("pulizia_curalavastoviglie")?.state === "on" && !canStart && !cureRun) {
      const n = this._num(this._st("lavaggi_curalavastoviglie"));
      chips.push(chip("mdi:spray-bottle", n !== null ? `${T.cleaner} (${n} ${T.washes})` : T.cleaner, c.scheduled));
    }
    // pastiglie rimaste: avviso quando sono poche, altrimenti solo il numero
    const tabs = this._num(this._st("pastiglie_rimaste"));
    if (tabs !== null) {
      if (tabs <= 0) chips.push(chip("mdi:pill-off", T.tablets_out, "var(--error-color, #db4437)"));
      else if (this._st("pastiglie_in_esaurimento")?.state === "on")
        chips.push(chip("mdi:pill-off", `${T.tablets_low} (${tabs})`, c.scheduled));
      else chips.push(chip("mdi:pill-multiple", `${tabs} ${T.tablets}`, "var(--secondary-text-color)"));
    }

    let actions = "";
    if (canStart && nextProg) {
      const delay = this._num(this._st("ritardo_avvio")) || 0;
      const pn = L === "en" ? nextProg.en : nextProg.name;
      // opzioni del prossimo avvio (come sul pannello: niente Smart Door su Zoom/Rapido/Prelavaggio, niente TABS sul Prelavaggio)
      const opt = (key, label, icon, allowed) => {
        const st = this._st(key);
        if (!st) return "";
        const on = st.state === "on" && allowed;
        return `<button class="opt ${on ? "on" : ""}" ${allowed ? `data-toggle="${key}"` : "disabled"}>
                  <ha-icon icon="${icon}"></ha-icon>${label}</button>`;
      };
      const opts = opt("avvio_tabs", "TABS", "mdi:pill", nextProg.code !== "P12")
        + opt("avvio_smart_door", "Smart Door", "mdi:door-sliding-open", !["P19", "P20", "P12"].includes(nextProg.code));
      // ritardo: − / + a passi di 30 minuti (0 = subito, massimo 23 ore)
      const delayCtl = this._st("ritardo_avvio") ? `<span class="delay">
          <span class="dlabel"><ha-icon icon="mdi:timer-play-outline"></ha-icon>${T.delay}</span>
          <button class="step" data-delay="-0.5" ${delay <= 0 ? "disabled" : ""}>−</button>
          <b>${delay > 0 ? this._hm(delay * 60) : T.now}</b>
          <button class="step" data-delay="0.5" ${delay >= 23 ? "disabled" : ""}>+</button>
        </span>` : "";
      // pulizia con curalavastoviglie: programma più caldo (Intensivo 75 °C), senza TABS né Smart Door, subito
      const cureSt = this._st("lavaggi_curalavastoviglie");
      const cureDue = this._st("pulizia_curalavastoviglie")?.state === "on";
      const hot = PROGRAMS.find((p) => p.code === "P2");
      const hotName = `${L === "en" ? hot?.en : hot?.name} 75 °C`;
      const cure = !cureSt || !hot || !this._st("avvia_pulizia") ? "" : cureDue ? `<div class="cure due">
          <ha-icon icon="mdi:spray-bottle"></ha-icon>
          <div class="ctext"><b>${T.cure_title}</b>
            <span class="cdue">${T.cure_due.replace("{n}", this._num(cureSt) ?? "")}</span>
            <span>${hotName}, ${T.cure_hint}</span></div>
          <button class="act cure-btn" data-act="cure"><ha-icon icon="mdi:play"></ha-icon>${T.cure_btn}</button>
        </div>` : `<button class="cure-link" data-act="cure"><ha-icon icon="mdi:spray-bottle"></ha-icon>
          ${T.cure_title} <span>· ${hotName}</span></button>`;
      actions = `<div class="actions col">${cure}
        <div class="ctrls"><span class="opts">${opts || `<span class="pickhint">${T.pick}</span>`}</span>${delayCtl}</div>
        <button class="act start wide" data-act="start" data-name="${pn}">
          <ha-icon icon="mdi:play"></ha-icon>${T.start} ${pn}${delay > 0 ? ` ${T.start_in} ${this._hm(delay * 60)}` : ""}
        </button></div>`;
    } else if (canStop) {
      actions = `<div class="actions"><span class="hint"></span>
        <button class="act stop" data-act="stop"><ha-icon icon="mdi:stop"></ha-icon>${T.stop}</button></div>`;
    }

    const power = pw !== null
      ? `<div class="power ${consuming ? "on" : ""}"><ha-icon icon="mdi:flash"></ha-icon>${
          pw >= 1000 ? (pw / 1000).toFixed(2) + " kW" : Math.round(pw) + " W"}</div>`
      : "";
    const remoteIcon = remote
      ? `<span class="remote" title="${T.remote}"><ha-icon icon="mdi:remote"></ha-icon></span>` : "";
    const showDw = this._config.show_dishwasher !== false;
    const xm = this._config.christmas ?? "auto";
    const today = new Date();
    const xmas = xm === true || xm === "on"
      || (xm === "auto" && (today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() <= 6)));
    // festone di lucine in alto e neve che scende
    const BULBS = ["#e53935", "#43a047", "#fbc02d", "#1e88e5", "#e53935", "#43a047", "#fbc02d", "#8e24aa", "#e53935", "#43a047", "#fbc02d", "#1e88e5"];
    const garland = !xmas ? "" : `<div class="x-garland" aria-hidden="true">
        <svg viewBox="0 0 1200 26" preserveAspectRatio="none"><path d="${
          Array.from({ length: 12 }, (_, i) => `${i ? "" : "M0 3 "}Q${i * 100 + 50} 25 ${i * 100 + 100} 3`).join(" ")}" class="x-wire"/></svg>
        ${BULBS.map((col, i) => `<i style="left:calc(${(i * 100 + 50) / 12}% - 4px);--b:${col};animation-delay:${(i % 4) * 0.45}s"></i>`).join("")}
      </div>`;
    const snow = !xmas ? "" : `<div class="x-snowfall" aria-hidden="true">${
      Array.from({ length: 16 }, (_, i) => {
        const left = (i * 61) % 100, dur = 7 + (i * 37) % 6, delay = -((i * 53) % 90) / 10, size = 10 + (i * 7) % 8;
        return `<span style="left:${left}%;font-size:${size}px;animation-duration:${dur}s;animation-delay:${delay}s">❄</span>`;
      }).join("")}</div>`;
    const visual = showDw
      ? this._dishwasher(kind, this._st("porta")?.state === "on", rem, parte, key, cureRun, xmas)
      : `<div class="badge ${kind === "running" ? "pulse" : ""}"><ha-icon icon="mdi:dishwasher"></ha-icon></div>`;

    this.shadowRoot.innerHTML = `
      <style>
        :host { --accent: ${accent}; }
        ha-card { padding: 16px; overflow: hidden; cursor: pointer; container-type: inline-size; }
        /* testata: disegno + stato */
        .hero { display: flex; gap: 14px; align-items: center; }
        .hero.small { align-items: flex-start; }
        .dw { flex: 0 0 104px; width: 104px; height: auto; overflow: visible; }
        .badge { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; flex: none;
                 background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--accent); }
        .badge ha-icon { --mdc-icon-size: 24px; }
        .badge.pulse ha-icon { animation: pulse 1.8s ease-in-out infinite; }
        .info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
        .top { display: flex; align-items: center; gap: 8px; }
        .name { flex: 1; min-width: 0; font-size: 15px; font-weight: 500; color: var(--secondary-text-color);
                white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .remote { display: inline-flex; color: var(--accent); }
        .remote ha-icon { --mdc-icon-size: 16px; }
        .power { display: flex; align-items: center; gap: 2px; font-size: 13px; font-weight: 500;
                 color: var(--secondary-text-color); white-space: nowrap; }
        .power ha-icon { --mdc-icon-size: 15px; }
        .power.on { color: ${c.running}; }
        .phase { display: flex; align-items: center; gap: 6px; color: var(--accent); font-weight: 600; font-size: 20px;
                 line-height: 1.2; min-width: 0; }
        .phase span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .phase ha-icon { --mdc-icon-size: 20px; flex: none; }
        .sub { font-size: 13px; color: var(--primary-text-color); opacity: .85;
               white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .times { display: flex; gap: 18px; margin-top: 6px; }
        .time { display: flex; flex-direction: column; }
        .time b { font-size: 18px; font-weight: 500; color: var(--primary-text-color); line-height: 1.15; white-space: nowrap; }
        .cap { font-size: 11px; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .04em; }
        .barrow { display: flex; align-items: center; gap: 8px; margin-top: 8px; font-size: 11px; color: var(--secondary-text-color); }
        .bar { flex: 1; position: relative; height: 6px; border-radius: 3px; overflow: hidden;
               background: var(--secondary-background-color); }
        .fill { height: 100%; border-radius: 3px; background: var(--accent); position: relative; overflow: hidden;
                transition: width .6s ease; }
        .fill.sweep::after { content: ""; position: absolute; inset: 0;
                background: linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent);
                transform: translateX(-100%); animation: sweep 2.2s ease-in-out infinite; }
        /* programmi */
        .programs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 2px;
                    margin-top: 14px; padding: 4px; border-radius: 14px; background: var(--secondary-background-color); }
        @container (min-width: 520px) { .programs { grid-template-columns: repeat(9, 1fr); } }
        .prog { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-width: 0;
                height: 46px; border-radius: 10px; color: var(--secondary-text-color); font-size: 10px; text-align: center; }
        .prog span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 2px; }
        .prog ha-icon { --mdc-icon-size: 18px; }
        .prog.sel { background: var(--card-background-color, #fff); color: var(--accent);
                    box-shadow: 0 1px 3px rgba(0,0,0,.18); font-weight: 600; }
        .prog.pick { cursor: pointer; transition: background .15s; }
        .prog.pick:hover { background: color-mix(in srgb, var(--accent) 10%, transparent); }
        .prog.next { background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); font-weight: 600; }
        /* etichette */
        .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
        .chips:empty { display: none; }
        .chip { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 12px; font-size: 12px;
                color: var(--chip); background: color-mix(in srgb, var(--chip) 14%, transparent); }
        .chip ha-icon { --mdc-icon-size: 14px; }
        /* comandi */
        .actions { display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin-top: 14px; }
        .actions.col { flex-direction: column; align-items: stretch; gap: 10px; padding-top: 12px;
                       border-top: 1px solid var(--divider-color, rgba(127,127,127,.25)); }
        .ctrls { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
        .opts { display: inline-flex; flex-wrap: wrap; gap: 6px; }
        .opt { display: inline-flex; align-items: center; gap: 5px; padding: 6px 12px; border-radius: 16px;
               border: 1px solid var(--divider-color, rgba(127,127,127,.35)); background: transparent; cursor: pointer;
               font-family: inherit; font-size: 12px; font-weight: 500; color: var(--secondary-text-color); white-space: nowrap; }
        .opt.on { border-color: transparent; color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); }
        .opt:disabled { opacity: .4; cursor: default; }
        .opt ha-icon { --mdc-icon-size: 15px; }
        .pickhint { font-size: 11px; color: var(--secondary-text-color); }
        .delay { display: inline-flex; align-items: center; gap: 4px; padding: 2px; border-radius: 18px;
                 background: var(--secondary-background-color); font-size: 12px; color: var(--secondary-text-color); }
        .delay b { min-width: 52px; text-align: center; color: var(--primary-text-color); font-size: 13px; font-weight: 500; }
        .dlabel { display: inline-flex; align-items: center; gap: 3px; padding-left: 8px; }
        .dlabel ha-icon { --mdc-icon-size: 15px; }
        .step { width: 28px; height: 28px; border-radius: 50%; border: none; background: var(--card-background-color, #fff);
                color: var(--primary-text-color); font-family: inherit; font-size: 16px; font-weight: 600; line-height: 1;
                cursor: pointer; padding: 0; box-shadow: 0 1px 2px rgba(0,0,0,.2); }
        .step:disabled { opacity: .35; cursor: default; box-shadow: none; }
        .act { display: inline-flex; align-items: center; gap: 6px; border: none; border-radius: 20px; padding: 9px 16px;
               font-family: inherit; font-size: 14px; font-weight: 600; line-height: 1; white-space: nowrap;
               cursor: pointer; color: #fff; background: var(--accent); }
        .act.wide { justify-content: center; padding: 12px 16px; border-radius: 14px; }
        .act.stop { background: var(--error-color, #db4437); }
        .act ha-icon { --mdc-icon-size: 18px; }
        .actions .hint { display: none; }
        .cure { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px;
                background: var(--secondary-background-color); }
        .cure > ha-icon { --mdc-icon-size: 22px; color: var(--accent); flex: none; }
        .cure.due { background: color-mix(in srgb, ${c.scheduled} 16%, transparent); }
        .cure.due > ha-icon { color: ${c.scheduled}; }
        .ctext { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
        .ctext b { font-size: 13px; font-weight: 600; color: var(--primary-text-color); }
        .ctext span { font-size: 11.5px; color: var(--secondary-text-color); }
        .ctext .cdue { color: ${c.scheduled}; font-weight: 500; }
        .act.cure-btn { padding: 8px 12px; font-size: 13px; background: var(--card-background-color, #fff);
                        color: var(--accent); box-shadow: 0 1px 3px rgba(0,0,0,.25); }
        .cure.due .act.cure-btn { background: ${c.scheduled}; color: #fff; }
        .sub.cure-sub { display: flex; align-items: center; gap: 4px; color: var(--accent); opacity: 1; font-weight: 500; }
        .sub.cure-sub ha-icon { --mdc-icon-size: 15px; }
        .cure-link { display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; border: none;
                     background: none; padding: 2px 0; cursor: pointer; font-family: inherit; font-size: 12.5px;
                     font-weight: 500; color: var(--accent); }
        .cure-link span { color: var(--secondary-text-color); font-weight: 400; }
        .cure-link ha-icon { --mdc-icon-size: 16px; }
        /* Natale */
        ha-card.xmas { position: relative; padding-top: 30px; }
        ha-card.xmas > :not(.x-garland):not(.x-snowfall) { position: relative; z-index: 1; }
        .x-garland { position: absolute; top: 0; left: 0; right: 0; height: 26px; pointer-events: none; z-index: 2; }
        .x-garland svg { position: absolute; inset: 0; width: 100%; height: 100%; }
        .x-wire { fill: none; stroke: color-mix(in srgb, #2e7d32 70%, var(--primary-text-color)); stroke-width: 1.6; vector-effect: non-scaling-stroke; }
        .x-garland i { position: absolute; top: 15px; width: 8px; height: 11px; border-radius: 50% 50% 50% 50% / 40% 40% 60% 60%;
                       background: var(--b); box-shadow: 0 0 6px 1px var(--b); animation: bulb 1.8s ease-in-out infinite; }
        .x-garland i::before { content: ""; position: absolute; top: -3px; left: 2px; width: 4px; height: 3px; border-radius: 1px;
                               background: color-mix(in srgb, var(--primary-text-color) 45%, transparent); }
        .x-snowfall { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 0; }
        .x-snowfall span { position: absolute; top: -14px; line-height: 1; opacity: 0;
                           color: color-mix(in srgb, #8fbfe8 85%, var(--primary-text-color)); animation: snow linear infinite; }
        .x-tree { --mdc-icon-size: 16px; color: #2e7d32; margin-right: 4px; vertical-align: -2px; }
        .x-snow { fill: #fbfdff; stroke: rgba(150, 180, 210, .55); stroke-width: .6; }
        .x-hat-red { fill: #d32f2f; stroke: #9a1f1f; stroke-width: .6; }
        .x-hat-fold { fill: none; stroke: #9a1f1f; stroke-width: .7; opacity: .6; }
        .x-fur { fill: #fbfdff; stroke: rgba(150, 180, 210, .7); stroke-width: .6; }
        .xmas .dw-spark { fill: #fbc02d; }
        @keyframes bulb { 0%,100% { opacity: 1; filter: brightness(1.1); } 50% { opacity: .45; box-shadow: none; } }
        @keyframes snow { 0% { transform: translate(0, 0) rotate(0deg); opacity: 0; } 10% { opacity: .95; }
                          90% { opacity: .8; } 100% { transform: translate(14px, 330px) rotate(200deg); opacity: 0; } }
        /* disegno della lavastoviglie */
        .s-steel-a { stop-color: color-mix(in srgb, var(--primary-text-color) 13%, var(--card-background-color, #fff)); }
        .s-steel-b { stop-color: color-mix(in srgb, var(--primary-text-color) 24%, var(--card-background-color, #fff)); }
        .s-tub-a { stop-color: color-mix(in srgb, var(--primary-text-color) 22%, var(--card-background-color, #fff)); }
        .s-tub-b { stop-color: color-mix(in srgb, var(--primary-text-color) 34%, var(--card-background-color, #fff)); }
        .dw-body { fill: color-mix(in srgb, var(--primary-text-color) 8%, var(--card-background-color, #fff));
                   stroke: color-mix(in srgb, var(--primary-text-color) 22%, transparent); stroke-width: 1.2; }
        .dw-panel { fill: color-mix(in srgb, var(--primary-text-color) 30%, var(--card-background-color, #fff)); }
        .dw-btn { fill: color-mix(in srgb, var(--primary-text-color) 55%, transparent); }
        .dw-screen { fill: #15171b; stroke: rgba(0,0,0,.4); stroke-width: .6; }
        .dw-text { fill: var(--accent); font: 700 8px/1 ui-monospace, monospace; text-anchor: middle; letter-spacing: .3px; }
        .dw-led { fill: var(--accent); filter: drop-shadow(0 0 1.5px var(--accent)); }
        .dw-led.blink { animation: blink 1.6s ease-in-out infinite; }
        .dw-led.slow { animation-duration: 3s; }
        .dw.off .dw-led { fill: color-mix(in srgb, var(--primary-text-color) 30%, transparent); filter: none; }
        .dw-front { stroke: color-mix(in srgb, var(--primary-text-color) 18%, transparent); stroke-width: .8; }
        .dw-tint { fill: color-mix(in srgb, var(--accent) 10%, transparent); }
        .dw.off .dw-tint { fill: transparent; }
        .dw-shine { fill: #fff; opacity: .07; }
        .dw-handle { fill: color-mix(in srgb, var(--primary-text-color) 40%, transparent); }
        .dw-plinth { fill: color-mix(in srgb, var(--primary-text-color) 25%, transparent); }
        .dw-tub { stroke: color-mix(in srgb, var(--primary-text-color) 25%, transparent); stroke-width: .8; }
        .dw-rack { stroke: color-mix(in srgb, var(--primary-text-color) 60%, transparent); stroke-width: 1.6; stroke-linecap: round; }
        .dw-tine { stroke: color-mix(in srgb, var(--primary-text-color) 45%, transparent); stroke-width: .9; stroke-linecap: round; }
        .dw-plate { stroke: rgba(80, 90, 105, .45); stroke-width: .6; }
        .dw-cup { fill: #e9eef3; stroke: rgba(80, 90, 105, .5); stroke-width: .7; }
        .dw-glassware { fill: rgba(200, 230, 255, .35); stroke: rgba(200, 225, 245, .85); stroke-width: .8; stroke-linecap: round; }
        .dw-basket { fill: color-mix(in srgb, var(--primary-text-color) 18%, transparent);
                     stroke: color-mix(in srgb, var(--primary-text-color) 55%, transparent); stroke-width: .9; }
        .dw-cutlery { stroke: #c9d1da; stroke-width: 1.6; stroke-linecap: round; }
        .dw-window { stroke: color-mix(in srgb, var(--accent) 55%, transparent); stroke-width: 1.4; }
        .dw-window.warm { stroke: rgba(255, 152, 0, .6); }
        .dw-door { stroke: color-mix(in srgb, var(--primary-text-color) 25%, transparent); stroke-width: 1; stroke-linejoin: round; }
        .dw-door-in { fill: color-mix(in srgb, var(--primary-text-color) 10%, transparent); }
        .dw-armbar { fill: color-mix(in srgb, var(--primary-text-color) 70%, transparent); }
        .dw-hub { fill: color-mix(in srgb, var(--primary-text-color) 80%, transparent); }
        .dw-arm { transform-box: fill-box; transform-origin: center; animation: arm 1.1s ease-in-out infinite alternate; }
        .dw-jet { stroke: var(--accent); stroke-width: 1.1; stroke-linecap: round; stroke-dasharray: 2.5 3; opacity: .85;
                  animation: jet .5s linear infinite; }
        .dw-bubble { fill: color-mix(in srgb, var(--accent) 22%, transparent); stroke: var(--accent); stroke-width: .9; opacity: 0;
                     animation: bubble 3.2s ease-in infinite; }
        .dw-drip { fill: color-mix(in srgb, var(--accent) 60%, #fff); opacity: 0; animation: drip 3s ease-in infinite; }
        .dw-air { fill: none; stroke: #ffa726; stroke-width: 1.3; stroke-linecap: round; opacity: 0;
                  animation: air 2.8s ease-in-out infinite; }
        .dw-warm { animation: glow 3s ease-in-out infinite; }
        .dw-spark { fill: var(--accent); opacity: 0; transform-box: fill-box; transform-origin: center;
                    animation: twinkle 2.6s ease-in-out infinite; }
        .dw.paused * { animation-play-state: paused !important; }
        @keyframes arm { from { transform: scaleX(1); } to { transform: scaleX(.18); } }
        @keyframes jet { to { stroke-dashoffset: -11; } }
        @keyframes bubble { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: .85; }
                            100% { transform: translateY(-58px); opacity: 0; } }
        @keyframes drip { 0% { transform: translateY(0); opacity: 0; } 10% { opacity: .9; }
                          80% { opacity: .7; } 100% { transform: translateY(56px); opacity: 0; } }
        @keyframes air { 0% { transform: translate(0, 0); opacity: 0; } 20% { opacity: .85; }
                         50% { transform: translate(2px, -22px); } 100% { transform: translate(-1px, -46px); opacity: 0; } }
        @keyframes glow { 0%,100% { opacity: .7; } 50% { opacity: 1; } }
        @keyframes twinkle { 0%,100% { opacity: 0; transform: scale(.4) rotate(0deg); }
                             45% { opacity: .95; transform: scale(1) rotate(20deg); } 70% { opacity: 0; } }
        @keyframes blink { 0%,100% { opacity: 1; } 50% { opacity: .25; } }
        @keyframes sweep { to { transform: translateX(100%); } }
        @keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.12); } }
        @media (prefers-reduced-motion: reduce) {
          .fill.sweep::after, .badge.pulse ha-icon, .dw *, .x-garland i { animation: none !important; }
          .x-snowfall { display: none; }
          .dw-bubble, .dw-drip, .dw-air, .dw-spark { opacity: 0; }
        }
      </style>
      <ha-card class="${xmas ? "xmas" : ""}">
        ${garland}${snow}
        <div class="hero ${showDw ? "" : "small"}">
          ${visual}
          <div class="info">
            <div class="top"><div class="name">${xmas ? `<ha-icon class="x-tree" icon="mdi:pine-tree"></ha-icon>` : ""}${nameHtml}</div>${remoteIcon}${power}</div>
            <div class="phase"><ha-icon icon="${phaseIcon}"></ha-icon><span>${phaseLabel}</span></div>
            ${cureRun
              ? `<div class="sub cure-sub"><ha-icon icon="mdi:spray-bottle"></ha-icon>${T.cure_run} · ${progHtml}${tempHtml}</div>`
              : progHtml && kind !== "off" ? `<div class="sub">${progHtml}${tempHtml}</div>` : ""}
            ${right ? `<div class="times">${right}</div>` : ""}
            ${bar}
          </div>
        </div>
        ${programs}
        <div class="chips">${chips.join("")}</div>
        ${actions}
      </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-key]").forEach((el) => el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this._hass.callService("select", "select_option", { entity_id: this._ent.programma_avvio, option: el.dataset.key });
    }));
    this.shadowRoot.querySelectorAll("[data-delay]").forEach((el) => el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const cur = this._num(this._st("ritardo_avvio")) || 0;
      const value = Math.min(23, Math.max(0, cur + parseFloat(el.dataset.delay)));
      this._hass.callService("number", "set_value", { entity_id: this._ent.ritardo_avvio, value });
    }));
    this.shadowRoot.querySelectorAll("[data-toggle]").forEach((el) => el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this._hass.callService("switch", "toggle", { entity_id: this._ent[el.dataset.toggle] });
    }));
    this.shadowRoot.querySelectorAll("[data-act]").forEach((el) => el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const act = el.dataset.act;
      const msg = act === "start" ? T.confirm_start.replace("{p}", el.dataset.name)
        : act === "cure" ? T.confirm_cure : T.confirm_stop;
      if (!window.confirm(msg)) return;
      const target = act === "start" ? this._ent.avvia : act === "cure" ? this._ent.avvia_pulizia : this._ent.ferma;
      this._hass.callService("button", "press", { entity_id: target })
        .catch((err) => window.alert(err && err.message ? err.message : String(err)));
    }));
    this.shadowRoot.querySelector("ha-card").addEventListener("click", () => {
      this._moreInfo(this._config.tap_entity || this._ent.stato);
    });
  }
}

/* ---------- editor visuale minimo ---------- */
class CandySimplyFiPlusCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    if (this._form) { this._addChristmas(); this._form.hass = hass; }
  }
  _addChristmas() {
    // scelta del tema di Natale, con le etichette nella lingua di Home Assistant
    const lang = langOf(this._hass);
    if (this._xmLang === lang) return;
    this._xmLang = lang;
    const T = TEXT[lang];
    const schema = this._form.schema.filter((x) => x.name !== "christmas");
    schema.push({ name: "christmas", selector: { select: { mode: "dropdown", options: [
      { value: "auto", label: T.xm_auto }, { value: "on", label: T.xm_on }, { value: "off", label: T.xm_off }] } } });
    this._form.schema = schema;
  }
  _render() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => {
        const T = TEXT[langOf(this._hass)];
        return { name: T.ed_name, show_programs: T.ed_programs, show_dishwasher: T.ed_dishwasher,
                 power_entity: T.ed_power, christmas: T.ed_christmas }[s.name] || s.name;
      };
      this._form.schema = [
        { name: "name", selector: { text: {} } },
        { name: "show_programs", selector: { boolean: {} } },
        { name: "show_dishwasher", selector: { boolean: {} } },
        { name: "power_entity", selector: { entity: { domain: "sensor" } } },
      ];
      if (this._hass) this._addChristmas();
      this._form.addEventListener("value-changed", (ev) => {
        const config = { ...this._config, ...ev.detail.value };
        if (!config.power_entity) delete config.power_entity;
        if (config.christmas === "auto") delete config.christmas;
        const e = new Event("config-changed", { bubbles: true, composed: true });
        e.detail = { config };
        this.dispatchEvent(e);
      });
      this.appendChild(this._form);
    }
    this._form.data = { show_programs: true, show_dishwasher: true, ...this._config,
      christmas: this._config.christmas === true ? "on" : this._config.christmas === false ? "off" : (this._config.christmas || "auto") };
    if (this._hass) this._form.hass = this._hass;
  }
}

if (!customElements.get("candy-simplyfi-plus-card")) {
  customElements.define("candy-simplyfi-plus-card", CandySimplyFiPlusCard);
  customElements.define("candy-simplyfi-plus-card-editor", CandySimplyFiPlusCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "candy-simplyfi-plus-card",
    name: TEXT[langOf()].card_name,
    description: TEXT[langOf()].card_desc,
    preview: true,
  });
  console.info(`%c CANDY SIMPLY-FI PLUS CARD %c v${CARD_VERSION} `,
    "color:#fff;background:#2E7DD7;font-weight:700", "color:#2E7DD7");
}
