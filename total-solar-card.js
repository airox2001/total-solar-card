/* Total Solar Card (total-solar-card) — scheda flusso energia (Sole / Rete / Batteria / Casa).
 * Fino alla 1.2.0 si chiamava casa-energia-card: quel nome resta registrato come alias,
 * così le plance con `type: custom:casa-energia-card` continuano a funzionare.
 * 2.1.0: con `discharge_time` (e `shutdown_soc`), mentre la batteria si scarica il riquadro sotto la batteria
 * mostra quanto manca alla soglia di stacco; in carica resta il tempo per arrivare al 100%.
 * 2.2.0: chiave facoltativa `style`: classic (predefinito, aspetto di sempre), modern (HUD al neon) e military
 * (console tattica). Modern e military hanno giorno e notte (da sun.sun) e usano le stesse chiavi di classic.
 * 2.3.0: chiave facoltativa `battery_style`, una scelta tra due batterie: `classic` (predefinito, la batteria di sempre) e `tank`
 * (serbatoio di liquido: livello = SOC, verde / ambra / rosso, onda e bolle che salgono in carica e scendono in scarica, ferma a riposo),
 * in tutti gli stili. Senza la chiave, con `classic` o con un valore non valido la batteria è quella di sempre (stesso HTML della 2.2.1). */
const CE_VERSION = "2.3.0";
const CE_HUD_STYLES = { modern: "futuristic", military: "military", futuristic: "futuristic" };
const CE_ESC = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

const CE_METEO = {
  "clear-night": "sereno", cloudy: "nuvoloso", exceptional: "eccezionale", fog: "nebbia",
  hail: "grandine", lightning: "temporale", "lightning-rainy": "temporale", partlycloudy: "poco nuvoloso",
  pouring: "pioggia forte", rainy: "pioggia", snowy: "neve", "snowy-rainy": "nevischio",
  sunny: "soleggiato", windy: "ventoso", "windy-variant": "ventoso",
};
const CE_GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
// ===== 2.3.0: battery_style = classic (predefinito) | tank; solo "tank" esatto accende il serbatoio, il resto è classic =====
// Solo CSS per il movimento (nessun timer); con prefers-reduced-motion niente onde né bolle. Nessun valore dall'utente entra nell'HTML.
const TSC_TANK_ON = (c) => !!c && c.battery_style === "tank";
const TSC_TANK_CSS = `
  .tk .wv, .tk .bb { display: none; }
  .tk.chg .wv, .tk.dis .wv, .tk.chg .bb, .tk.dis .bb { display: inline; }
  .tk.chg .flat, .tk.dis .flat { display: none; }
  .tk-l { transition: transform 1.4s cubic-bezier(.3,.7,.3,1); }
  .tk-l.off { opacity: 0; }
  .tk .wv1 { animation: tkw 2.2s linear infinite; }
  .tk .wv2 { animation: tkw 3.6s linear infinite reverse; }
  .tk.dis .wv1 { animation-direction: reverse; }
  .tk.dis .wv2 { animation-direction: normal; }
  .tk.chg .bb circle { animation: tkup var(--du, 2.6s) ease-in infinite; }
  .tk.dis .bb circle { animation: tkdn var(--du, 2.6s) ease-in infinite; }
  @keyframes tkw { to { transform: translateX(var(--tkp)); } }
  @keyframes tkup { 0% { transform: translateY(var(--tkd)); opacity: 0; } 15%, 80% { opacity: .9; } 100% { transform: translateY(0); opacity: 0; } }
  @keyframes tkdn { 0% { transform: translateY(0); opacity: 0; } 20%, 85% { opacity: .9; } 100% { transform: translateY(var(--tkd)); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .tk *, .tk { animation: none !important; transition: none !important; } .tk .bb { display: none !important; } }`;
// o: area interna del liquido {x, y, w, h, r}, g: {G, A, R, N} = [colore alto, colore basso, opacità alto, opacità basso], crest: colore della cresta
function tscTankSvg(o) {
  const { x, y, w, h, r } = o, P = w / 2, f = (n) => +n.toFixed(2);
  const wave = (amp, ph) => {
    let d = `M${f(x - 2 * P + ph)} ${y}`;
    for (let i = 0; i < 6; i++) d += ` q${f(P / 4)} ${-amp} ${f(P / 2)} 0 t${f(P / 2)} 0`;
    return `${d} V${y + h + 12} H${f(x - 2 * P + ph)} Z`;
  };
  const crest = (amp, ph) => { let d = `M${f(x - 2 * P + ph)} ${y}`; for (let i = 0; i < 6; i++) d += ` q${f(P / 4)} ${-amp} ${f(P / 2)} 0 t${f(P / 2)} 0`; return d; };
  const gr = Object.keys(o.g).map((k) => { const [a, b, oa, ob] = o.g[k]; return `<linearGradient id="tk-g${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}" stop-opacity="${oa}"/><stop offset="1" stop-color="${b}" stop-opacity="${ob}"/></linearGradient>`; }).join("");
  const bub = [[.18, 2.2, 0, 2.4], [.42, 1.5, -.9, 2.9], [.66, 2.6, -1.7, 2.2], [.84, 1.3, -.4, 3.3], [.3, 1.2, -2.2, 2.7], [.55, 1.8, -1.3, 3.6]]
    .map(([px, rr, dl, du]) => `<circle cx="${f(x + px * w)}" cy="${y + 5}" r="${rr}" fill="${o.bub}" style="animation-delay:${dl}s;--du:${du}s"/>`).join("");
  const ticks = [.25, .5, .75].map((q) => `<path d="M${x + w - 9} ${f(y + h - q * h)}h7" stroke="${o.tick}" stroke-width="1.3" stroke-linecap="round"/>`).join("");
  return `<defs><clipPath id="tk-c"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>${gr}</defs>
<g id="tk" class="tk idle" style="--tkp:${f(P)}px">
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${o.bg}"/>
<g clip-path="url(#tk-c)"><g id="tk-l" class="tk-l off" style="transform:translateY(${h}px)">
<path class="wv wv2 lq" d="${wave(2.2, P / 2)}" fill="url(#tk-gN)" opacity=".5"/>
<g class="wv wv1"><path class="lq" d="${wave(3, 0)}" fill="url(#tk-gN)"/><path d="${crest(3, 0)}" fill="none" stroke="${o.crest}" stroke-width="1.4" opacity=".8"/></g>
<rect class="flat lq" x="${x}" y="${y}" width="${w}" height="${h + 12}" fill="url(#tk-gN)"/>
<rect class="flat" x="${x}" y="${y}" width="${w}" height="1.6" fill="${o.crest}" opacity=".8"/>
<g class="bb" id="tk-bb">${bub}</g>
</g></g>
${ticks}
<rect x="${x + 4}" y="${y + 6}" width="${f(w * 0.13)}" height="${h - 12}" rx="${f(w * 0.065)}" fill="#fff" opacity="${o.shine}"/>
</g>`;
}
// Livello colore: rosso a 20% o meno (o, in scarica, entro 10 punti dallo stacco), ambra fino al 50%, verde sopra; N = nessun dato.
const tscTankLvl = (soc, vicino) => (soc === null ? "N" : soc <= 20 || vicino ? "R" : soc <= 50 ? "A" : "G");
// card._tkO = geometria usata da tscTankSvg; mode: chg | dis | idle. Aggiorna il DOM solo se qualcosa è cambiato.
function tscTankSet(card, soc, mode, lvl) {
  const o = card._tkO, R = card.shadowRoot, k = `${soc}|${mode}|${lvl}`;
  if (!o || !R || card._tkK === k) return;
  const tk = R.getElementById("tk"), l = R.getElementById("tk-l"), bb = R.getElementById("tk-bb");
  if (!tk || !l || !bb) return;
  card._tkK = k;
  const p = soc === null ? 0 : Math.max(0, Math.min(100, soc)) / 100, empty = p <= 0;
  tk.setAttribute("class", `tk ${empty ? "idle" : mode}`);
  l.classList.toggle("off", empty);
  l.style.transform = `translateY(${((1 - p) * o.h).toFixed(1)}px)`;
  bb.style.setProperty("--tkd", `${Math.max(0, p * o.h - 8).toFixed(1)}px`);
  R.querySelectorAll("#tk .lq").forEach((e) => e.setAttribute("fill", `url(#tk-g${lvl})`));
}

const CE_MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

class TotalSolarCard extends HTMLElement {
  static getStubConfig() {
    return {
      pv: "sensor.pv_power", grid: "sensor.grid_power", load: "sensor.load_power",
      battery_soc: "sensor.battery_soc", battery_charge: "sensor.battery_charge_power",
      battery_discharge: "sensor.battery_discharge_power", weather: "weather.home",
    };
  }

  setConfig(config) {
    if (!config.pv || !config.load) throw new Error("Servono almeno 'pv' e 'load'");
    // 2.2.0: style modern / military -> disegno HUD (elemento interno total-solar-card-hud); altrimenti classic.
    const hs = config.style != null && Object.prototype.hasOwnProperty.call(CE_HUD_STYLES, config.style) ? CE_HUD_STYLES[config.style] : null;
    if (hs) {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      [...this.shadowRoot.childNodes].forEach((n) => { if (n.localName !== "card-mod") n.remove(); });
      const st = document.createElement("style"); st.textContent = ":host{display:block}";
      this._hud = document.createElement("total-solar-card-hud");
      this._hud.setConfig({ ...config, style: hs });
      this.shadowRoot.append(st, this._hud);
      this._config = { ...config };
      this._built = true;
      if (this._hass) this._hud.hass = this._hass;
      return;
    }
    this._hud = null;
    this._config = { appliance_min_w: 5, appliances: [], grid_name: "", ...config };
    this._config.row_size = this._config.row_size || 7;
    this._config.max_appliances = Math.max(this._config.max_appliances || 0, this._config.row_size * 2);
    this._built = false;
    // svuota la scheda ma tiene l'elemento <card-mod>, se c'è
    if (this.shadowRoot) [...this.shadowRoot.childNodes].forEach((n) => { if (n.localName !== "card-mod") n.remove(); });
  }

  getCardSize() { return 8; }
  getGridOptions() { return { columns: "full", rows: "auto", min_rows: 6 }; }

  connectedCallback() {
    this._tick();
    this._timer = setInterval(() => this._tick(), 20000);
  }
  disconnectedCallback() { clearInterval(this._timer); }

  set hass(hass) {
    this._hass = hass;
    if (this._nf(hass)) return;
    if (this._hud) { this._hud.hass = hass; return; }
    if (!this._built) this._build();
    this._update();
  }

  // 2.2.1: 'pv' o 'load' inesistente -> «Entità non trovata: <id>» dentro ha-card; si riprende da sola quando compare.
  _nf(hass) {
    if (!this._config) return false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const st = (hass && hass.states) || {}, id = [this._config.pv, this._config.load].find((e) => !st[e]);
    let m = this.shadowRoot.getElementById("tsc-nf");
    const others = () => [...this.shadowRoot.children].filter((n) => n !== m && n.localName !== "style" && n.localName !== "card-mod");
    if (id) {
      const lg = String((hass && ((hass.locale && hass.locale.language) || hass.language)) || "");
      if (!m) {
        m = document.createElement("ha-card"); m.id = "tsc-nf"; m.setAttribute("role", "alert");
        m.innerHTML = '<div style="padding:16px;border-radius:inherit;background:var(--ha-card-background,var(--card-background-color,#fff));color:var(--error-color,#db4437);font-weight:600;overflow-wrap:anywhere"></div>';
        this.shadowRoot.appendChild(m);
      }
      others().forEach((n) => { n.style.display = "none"; });
      m.firstChild.textContent = `${lg && !lg.startsWith("it") ? "Entity not found" : "Entità non trovata"}: ${id}`;
      return true;
    }
    if (m) { m.remove(); m = null; others().forEach((n) => { n.style.display = ""; }); }
    return false;
  }

  _num(id) {
    if (!id || !this._hass) return null;
    const s = this._hass.states[id];
    if (!s) return null;
    const v = parseFloat(s.state);
    return isNaN(v) ? null : v;
  }

  _fmt(w) {
    if (w === null) return "—";
    const a = Math.abs(w);
    if (a < 1000) return `${Math.round(a)} W`;
    return `${(a / 1000).toFixed(1).replace(".", ",")} kW`;
  }
  _fmtBig(w) {
    if (w === null) return ["—", ""];
    const a = Math.abs(w);
    if (a < 1000) return [`${Math.round(a)}`, "W"];
    return [(a / 1000).toFixed(1).replace(".", ","), "kW"];
  }
  _dur(w) {
    const kw = Math.abs(w || 0) / 1000;
    return Math.max(0.9, 5 - kw * 1.1).toFixed(1) + "s";
  }

  _tick() {
    if (!this.shadowRoot || !this._built || this._hud) return;
    const n = new Date();
    const $ = (i) => this.shadowRoot.getElementById(i);
    $("ora").textContent = `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
    $("data").textContent = `${CE_GIORNI[n.getDay()]} ${n.getDate()} ${CE_MESI[n.getMonth()]}`;
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const _cm = [...this.shadowRoot.children].filter((n) => n.localName === "card-mod");
    // 2.3.0: battery_style: tank -> serbatoio di liquido al posto della batteria
    const tk = TSC_TANK_ON(this._config);
    this._tkK = null;
    this._tkO = tk ? { x: 805, y: 326, w: 50, h: 120, r: 11, bg: "rgba(228,231,246,.55)", crest: "#ffffff", bub: "rgba(255,255,255,.85)", tick: "rgba(42,42,58,.45)", shine: .4,
      g: { G: ["#8ce99a", "#2f9e44", 1, 1], A: ["#ffd43b", "#f08c00", 1, 1], R: ["#ffa8a8", "#e03131", 1, 1], N: ["#dee2e6", "#adb5bd", 1, 1] } } : null;
    this.shadowRoot.innerHTML = `
<style>
  :host { display:block; }
  ha-card { background: transparent !important; border: none !important; box-shadow: none !important; overflow: hidden; border-radius: 28px; }
  .wrap { position: relative; container-type: inline-size; aspect-ratio: 5 / 3; border-radius: 28px; overflow: hidden;
    background: radial-gradient(120% 90% at 50% 0%, #ffffff 0%, #eef0fb 45%, #e4e6f6 100%);
    color: #2a2a3a; font-family: var(--primary-font-family, -apple-system, "Segoe UI", Roboto, sans-serif); }
  svg { position:absolute; inset:0; width:100%; height:100%; }
  .lbl { position:absolute; transform: translate(-50%, -50%); text-align:center; line-height:1.15; white-space:nowrap; }
  .cap { font-size: 1.15cqw; letter-spacing: .18em; text-transform: uppercase; font-weight: 600; opacity: .7; }
  .val { font-size: 2.6cqw; font-weight: 400; }
  .sub { font-size: 1.1cqw; opacity: .55; }
  #ora { position:absolute; left:4%; top:5%; font-size: 6.2cqw; font-weight: 300; letter-spacing: .02em; }
  #data { position:absolute; left:4.3%; top:17.5%; font-size: 1.6cqw; opacity: .75; }
  #meteo { position:absolute; right:4%; top:5%; text-align:right; }
  #temp { font-size: 4.4cqw; font-weight: 300; }
  #cond { font-size: 1.5cqw; opacity: .7; margin-top: -.3cqw; }
  .trow, .wrow { display:flex; align-items:center; justify-content:flex-end; gap:.6cqw; }
  .therm, .turb, .warr { position: static !important; inset: auto !important; flex: none; }
  .therm { width:2.8cqw; height:5.6cqw; overflow:visible; }
  #th-ice { display:none; }
  .therm.ice #th-ice { display:inline; }
  #th-ice .sp { animation: tw 2.4s ease-in-out infinite; }
  #th-ice .frost { animation: glow 4s ease-in-out infinite; }
  .warr { width:1.7cqw; height:1.7cqw; }
  .turb { width:3.4cqw; height:4.3cqw; }
  .wrow { margin-top:.8cqw; }
  #wind-v { font-size:1.6cqw; font-weight:600; line-height:1.1; }
  #wind-d { font-size:1.05cqw; opacity:.6; }
  #rotor { transform-origin:20px 15px; transform-box: view-box; animation: spin linear infinite; animation-duration: 3s; }
  @keyframes spin { to { transform: rotate(360deg); } }
  #sole-v { font-size: 2.5cqw; font-weight: 600; color:#5a2a00; }
  #sole-v small { font-size: 1.2cqw; font-weight: 500; }
  #sole-c { font-size: 1cqw; letter-spacing:.2em; font-weight:700; color:#6a3a10; opacity:.75; }
  #casa-v { font-size: 7.2cqw; font-weight: 300; }
  #casa-v small { font-size: 2.2cqw; margin-left:.4cqw; }
  .split .cap { font-size: 1cqw; }
  .split .val { font-size: 1.9cqw; }
  .fv .cap { color:#d9480f; opacity: 1; }
  .en .cap { color:#1c7ed6; opacity: 1; }
  .el { position:absolute; transform: translate(-50%, 0); text-align:center; font-size: 1.05cqw; line-height:1.2; }
  .el .ic { width: 3.6cqw; height: 3.6cqw; margin: 0 auto .5cqw; border-radius: 50%; border: .18cqw solid #6c6f86;
    display:flex; align-items:center; justify-content:center; background: rgba(255,255,255,.7); }
  .el ha-icon { --mdc-icon-size: 2cqw; color:#4a4d63; }
  .el b { display:block; font-size: 1.15cqw; }
  .bat-st { font-weight:600; }
  #apps2 { display:none; container-type:inline-size; grid-template-columns:repeat(7,1fr); row-gap:1cqw; padding:1.2cqw 2cqw 2cqw; background:#e4e6f6; color:#2a2a3a; font-family: var(--primary-font-family, -apple-system, "Segoe UI", Roboto, sans-serif); border-top:.12cqw dashed rgba(59,130,246,.35); }
  #apps2.on { display:grid; }
  #apps2 .el { position:static; transform:none; }
  #apps2 .el .ic { border-color:#3b82f6; }
  .wrap.two { border-radius:28px 28px 0 0; }
  path.base { fill:none; stroke-linecap: round; stroke-width: 9; opacity: .13; }
  path.glow { fill:none; stroke-linecap: round; stroke-width: 7; opacity: 0; filter: url(#bl); transition: opacity .6s; }
  path.dots { fill:none; stroke-linecap: round; stroke-width: 6; stroke-dasharray: 0.1 16; opacity: 0; transition: opacity .6s;
    animation: flow linear infinite; animation-duration: 3s; }
  .on path.glow { opacity: .55; }
  .on path.dots { opacity: 1; }
  @keyframes flow { to { stroke-dashoffset: -33; } }
  #sky { position:absolute; left:0; top:0; width:100%; height:46%; overflow:hidden; pointer-events:none; }
  .drop { position:absolute; top:-12%; width:.15cqw; height:2.2cqw; border-radius:2px; background:linear-gradient(transparent,#4c6ef5); opacity:.55; animation:rain linear infinite; }
  @keyframes rain { to { transform: translate(-2cqw, 32cqw); } }
  .flake { position:absolute; top:-6%; width:.7cqw; height:.7cqw; border-radius:50%; background:#fff; box-shadow:0 0 .5cqw #91a7ff; opacity:.95; animation:snow linear infinite; }
  @keyframes snow { 0% { transform:translate(0,0); } 50% { transform:translate(1.5cqw,15cqw); } 100% { transform:translate(-1cqw,31cqw); } }
  .cloud { position:absolute; left:0; animation:drift linear infinite; filter: drop-shadow(0 .5cqw .7cqw rgba(40,40,80,.12)); }
  .cloud i { position:absolute; border-radius:50%; }
  #veil { position:absolute; left:0; top:0; width:100%; height:48%; overflow:hidden; pointer-events:none; }
  .band { position:absolute; left:-30%; width:160%; height:7cqw; background:linear-gradient(90deg,transparent,rgba(232,234,242,.82) 30%,rgba(232,234,242,.82) 70%,transparent); filter:blur(1.2cqw); animation:band ease-in-out infinite alternate; }
  @keyframes band { from { transform:translateX(-8%); } to { transform:translateX(8%); } }
  .wrap.fog #sun-orb { filter: blur(3px); opacity:.6; }
  .wrap.fog #sun-halo { filter: blur(6px); }
  @keyframes drift { from { transform:translateX(-25cqw); } to { transform:translateX(110cqw); } }
  .sunglow { position:absolute; left:50%; top:47%; width:34cqw; height:34cqw; transform:translate(-50%,-50%); background:radial-gradient(rgba(255,196,70,.4),transparent 62%); animation:glow 5s ease-in-out infinite; }
  @keyframes glow { 50% { opacity:.45; } }
  .star { position:absolute; width:.32cqw; height:.32cqw; border-radius:50%; background:#7c83b0; animation:tw 3s ease-in-out infinite; }
  @keyframes tw { 50% { opacity:.15; } }
  .flash { position:absolute; inset:0; background:#fff; opacity:0; animation:flash 7s infinite; }
  @keyframes flash { 0%,90%,100% { opacity:0; } 91% { opacity:.75; } 92% { opacity:0; } 94% { opacity:.55; } 95% { opacity:0; } }
  @keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
  .money { position:absolute; transform:translate(-50%,-50%); padding:.45cqw .9cqw; border-radius:1.2cqw; font-size:1.25cqw; font-weight:700; line-height:1.2; text-align:center; white-space:nowrap; display:none; backdrop-filter:blur(4px); }
  .money small { display:block; font-size:.85cqw; font-weight:600; opacity:.75; letter-spacing:.08em; text-transform:uppercase; }
  .money.on { display:block; }
  #m-grid { left:17%; top:66%; background:rgba(255,59,92,.12); border:.15cqw solid #ff3b5c; color:#c9184a; box-shadow:0 0 1.2cqw rgba(255,59,92,.35); }
  #m-sun { left:72.5%; top:38%; background:rgba(46,232,108,.13); border:.15cqw solid #2EE86C; color:#2b8a3e; box-shadow:0 0 1.2cqw rgba(46,232,108,.35); }
  #sun-orb.on { animation: pulse 4s ease-in-out infinite; transform-origin: 500px 130px; transform-box: view-box; }${tk ? TSC_TANK_CSS + `
  #bat-soc { font-size: 1.75cqw !important; font-weight: 700 !important; padding: .1cqw .6cqw; border-radius: 1cqw; background: rgba(255,255,255,.88); box-shadow: 0 .15cqw .5cqw rgba(42,42,58,.2); }
  @container (max-width: 560px) { #bat-soc { font-size: 2.5cqw !important; padding: .1cqw .7cqw; } }` : ""}
</style>
<ha-card><div class="wrap">
<div id="sky"></div>
<svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet">
  <defs>
    <filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
    <radialGradient id="sunG" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffd25e"/><stop offset=".7" stop-color="#ff9f1c"/><stop offset="1" stop-color="#f77f00"/></radialGradient>
    <radialGradient id="moonG" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#f4f5fb"/><stop offset="1" stop-color="#b9bdd3"/></radialGradient>
    <radialGradient id="halo"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
    <linearGradient id="batG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ce99a"/><stop offset="1" stop-color="#2f9e44"/></linearGradient>
    <linearGradient id="batR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa8a8"/><stop offset="1" stop-color="#e03131"/></linearGradient>
    <clipPath id="batClip"><rect x="806" y="336" width="48" height="108" rx="12"/></clipPath>
  </defs>

  <!-- Rete → casa -->
  <g id="f-grid" stroke="#3b82f6">
    <path class="base" d="M208,236 C310,236 285,402 380,402"/>
    <path class="glow" d="M208,236 C310,236 285,402 380,402"/>
    <path class="dots" d="M208,236 C310,236 285,402 380,402"/>
  </g>
  <!-- Sole → casa (3 raggi) -->
  <g id="f-sun" stroke="#ff922b">
    <path class="base" d="M528,170 L550,214"/><path class="glow" d="M528,170 L550,214"/><path class="dots" d="M528,170 L550,214"/>
    <path class="base" d="M472,170 L450,214"/><path class="glow" d="M472,170 L450,214"/><path class="dots" d="M472,170 L450,214"/>
    <path class="base" d="M612,268 C680,262 710,300 710,352"/><path class="glow" d="M612,268 C680,262 710,300 710,352"/><path class="dots" d="M612,268 C680,262 710,300 710,352"/>
  </g>
  <!-- Sole → batteria -->
  <g id="f-charge" stroke="#40c057">
    <path class="base" d="M750,380 L798,380"/>
    <path class="glow" d="M750,380 L798,380"/>
    <path class="dots" d="M750,380 L798,380"/>
  </g>
  <!-- Batteria → casa -->
  <g id="f-dis" stroke="#40c057">
    <path class="base" d="M798,404 L750,404"/>
    <path class="glow" d="M798,404 L750,404"/>
    <path class="dots" d="M798,404 L750,404"/>
  </g>
  <g id="f-inv" stroke="#ff922b"><path class="base" d="M670,392 L622,392"/><path class="glow" d="M670,392 L622,392"/><path class="dots" d="M670,392 L622,392"/></g>
  <g id="f-app"></g>

  <!-- Sole / luna -->
  <circle cx="500" cy="130" r="78" fill="url(#halo)" id="sun-halo"/>
  <circle id="sun-orb" cx="500" cy="130" r="48" fill="url(#sunG)"/>

  <!-- Casa -->
  <path d="M380,290 L500,205 L620,290 L620,470 L380,470 Z" fill="rgba(255,255,255,.88)" stroke="#2a2a3a" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="524,222 602,277 611,264 533,209" fill="#1e3a8a" stroke="#2a2a3a" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M550,240 L559,227 M576,259 L585,246" stroke="#ffffff" stroke-opacity=".7" stroke-width="1.4"/>
  <polygon points="476,222 398,277 389,264 467,209" fill="#1e3a8a" stroke="#2a2a3a" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M450,240 L441,227 M424,259 L415,246" stroke="#ffffff" stroke-opacity=".7" stroke-width="1.4"/>
  <line x1="398" y1="425" x2="602" y2="425" stroke="#2a2a3a" stroke-opacity=".15" stroke-width="1.5"/>

  <!-- Traliccio rete -->
  <g stroke="#3b5bdb" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(170,222)">
    <path d="M0,-34 L-14,30 M0,-34 L14,30 M-20,-18 L20,-18 M-14,-4 L14,-4 M-9,-18 L9,-4 M9,-18 L-9,-4 M-10,12 L10,12 M-12,30 L12,30"/>
  </g>

  <!-- Inverter -->
  <rect x="670" y="354" width="80" height="72" rx="14" fill="rgba(255,255,255,.92)" stroke="#2a2a3a" stroke-width="2.2"/>
  <!-- Batteria -->
  ${tk ? `<path d="M808 450l-5 9h54l-5-9" fill="#d5d8e6" stroke="#2a2a3a" stroke-width="2" stroke-linejoin="round"/>
  <rect x="813" y="310" width="34" height="13" rx="4" fill="#2a2a3a" opacity=".8"/><rect x="824" y="304" width="12" height="7" rx="2" fill="#2a2a3a" opacity=".6"/>
  <rect x="800" y="321" width="60" height="130" rx="16" fill="rgba(255,255,255,.85)"/>
  ${tscTankSvg(this._tkO)}
  <rect x="800" y="321" width="60" height="130" rx="16" fill="none" stroke="#2a2a3a" stroke-width="2.2"/>
  <rect x="793" y="375" width="8" height="10" rx="2" fill="#6c6f86"/><rect x="793" y="399" width="8" height="10" rx="2" fill="#6c6f86"/>` : `<rect x="818" y="320" width="24" height="10" rx="3" fill="#2a2a3a" opacity=".75"/>
  <rect x="800" y="330" width="60" height="120" rx="16" fill="rgba(255,255,255,.85)" stroke="#2a2a3a" stroke-width="2.2"/>
  <g clip-path="url(#batClip)"><rect id="bat-fill" x="806" y="444" width="48" height="0" fill="url(#batG)"/></g>`}
</svg>
<div id="veil"></div>

<div id="ora">--:--</div><div id="data"></div>
<div id="meteo">
  <div class="trow"><svg class="therm" viewBox="-10 -6 40 64"><g id="th-ice"><ellipse class="frost" cx="10" cy="28" rx="19" ry="30" fill="#d0ebff" opacity=".55"/><polygon points="-8,40 -1,34 4,38 3,50 -6,51" fill="#a5d8ff" fill-opacity=".75" stroke="#4dabf7" stroke-width=".9"/><polygon points="17,36 25,33 29,42 24,51 16,49" fill="#a5d8ff" fill-opacity=".75" stroke="#4dabf7" stroke-width=".9"/><polygon points="-6,10 0,6 4,14 -2,20" fill="#d0ebff" fill-opacity=".8" stroke="#74c0fc" stroke-width=".8"/><polygon points="18,4 26,8 23,17 16,14" fill="#d0ebff" fill-opacity=".8" stroke="#74c0fc" stroke-width=".8"/><polygon points="2,51 18,51 15,56 5,56" fill="#e7f5ff" stroke="#74c0fc" stroke-width=".8"/></g><rect x="6" y="3" width="8" height="35" rx="4" fill="#fff" stroke="#2a2a3a" stroke-width="1.5"/><rect id="th-fill" x="8" y="20" width="4" height="18" fill="#ffa94d"/><circle id="th-bulb" cx="10" cy="43" r="7" fill="#ffa94d" stroke="#2a2a3a" stroke-width="1.5"/><g id="th-ice2" class="sp-g"></g><g id="th-ice-top" style="display:none"><path d="M6,3 L7,9 L8,4 L9,10 L11,4 L12,9 L14,3" fill="#e7f5ff" stroke="#4dabf7" stroke-width=".7"/><g class="sp" stroke="#fff" stroke-width="1"><path d="M-4,26 l0,6 M-7,29 l6,0"/></g><g class="sp" stroke="#fff" stroke-width="1" style="animation-delay:-1.2s"><path d="M24,24 l0,6 M21,27 l6,0"/></g><g class="sp" stroke="#e7f5ff" stroke-width=".9" style="animation-delay:-.6s"><path d="M22,-2 l0,5 M19.5,.5 l5,0"/></g></g></svg><div id="temp">—</div></div>
  <div id="cond"></div>
  <div class="wrow"><svg class="warr" viewBox="0 0 20 20"><path id="w-arrow" d="M10,2 L15,17 L10,13 L5,17 Z" fill="#4c6ef5"/></svg><svg class="turb" viewBox="0 0 40 50"><path d="M19,16 L18,49 L22,49 L21,16 Z" fill="#9aa0b8"/><g id="rotor"><g><line x1="20" y1="15" x2="20" y2="4" stroke="#6c6f86" stroke-width="1.6"/><path d="M16,4 A4,4 0 0 0 24,4 Z" fill="#4a4d63"/></g><g transform="rotate(120 20 15)"><line x1="20" y1="15" x2="20" y2="4" stroke="#6c6f86" stroke-width="1.6"/><path d="M16,4 A4,4 0 0 0 24,4 Z" fill="#4a4d63"/></g><g transform="rotate(240 20 15)"><line x1="20" y1="15" x2="20" y2="4" stroke="#6c6f86" stroke-width="1.6"/><path d="M16,4 A4,4 0 0 0 24,4 Z" fill="#4a4d63"/></g><circle cx="20" cy="15" r="2.6" fill="#2a2a3a"/></g></svg><div style="text-align:right"><div id="wind-v">—</div><div id="wind-d">vento</div></div></div>
</div>

<div class="lbl" style="left:50%;top:21.7%"><div id="sole-v">—</div><div id="sole-c">SOLE</div></div>
<div class="lbl" style="left:83%;top:81%"><div class="sub">Prodotto oggi</div><div style="font-size:1.5cqw;font-weight:600;color:#d9480f" id="prod-oggi">—</div></div>

<div class="lbl" style="left:17%;top:51%"><div class="cap" id="rete-c">Rete</div><div class="val" id="rete-v">—</div><div class="sub" id="rete-s"></div></div>

<div class="lbl" style="left:83%;top:64%;transform:translate(-50%,-50%)"><div style="font-size:1.6cqw;font-weight:600" id="bat-soc"></div></div>
<div class="lbl" style="left:89.5%;top:62%;text-align:left;transform:translate(0,-50%)">
  <div class="cap">Batteria</div><div class="val" id="bat-v">—</div><div class="sub bat-st" id="bat-st"></div><div class="sub" id="bat-s"></div></div>
<div id="ch-box" style="position:absolute;right:1.2%;top:71%;padding:.5cqw .9cqw;border-radius:1cqw;background:rgba(255,255,255,.8);border:.12cqw solid #8ce99a;font-size:1cqw;line-height:1.25;white-space:nowrap;display:none"><div style="display:flex;align-items:center;gap:.4cqw"><ha-icon id="ch-ic" icon="mdi:battery-charging-high" style="--mdc-icon-size:2.2cqw;color:#2f9e44;flex:none"></ha-icon><div><div style="opacity:.6" id="ch-cap">Carica al 100%</div><div style="font-size:1.3cqw;font-weight:600;color:#2f9e44" id="ch-time">—</div><div style="opacity:.75;font-size:.95cqw" id="ch-sub"></div></div></div></div>

<div class="lbl" style="left:50%;top:57%"><div class="cap">Casa</div><div id="casa-v">—</div></div>
<div class="lbl split fv" style="left:44%;top:75.2%"><div class="cap">Inverter</div><div class="val" id="casa-fv">—</div></div>
<div class="lbl split en" style="left:56%;top:75.2%"><div class="cap" id="casa-en-c">Rete</div><div class="val" id="casa-en">—</div></div>

<div class="lbl" style="left:77.4%;top:60.3%;font-size:1.05cqw;font-weight:600;color:#2f9e44" id="bat-in"></div>
<div class="lbl" style="left:77.4%;top:70.3%;font-size:1.05cqw;font-weight:600;color:#2f9e44" id="bat-out"></div>
<div class="lbl" style="left:71%;top:74%"><div class="cap">Inverter</div></div>
<div class="lbl" style="left:71%;top:65%"><div style="font-size:1.6cqw;font-weight:600" id="inv-v">—</div></div>
<div class="money" id="m-grid"></div><div class="money" id="m-sun"></div>
<div id="apps"></div>
</div><div id="apps2"></div></ha-card>`;
    _cm.forEach((n) => this.shadowRoot.appendChild(n));
    this._built = true;
    this._appKey = null;
    this._tick();
  }

  _drawSky(m) {
    const r = (a, b) => a + Math.random() * (b - a);
    let h = "";
    let v = "";
    const clouds = (n, c, d = 70, hl = "rgba(240,241,248,.97)") => {
      for (let i = 0; i < n; i++) {
        const W = r(12, 22);
        const p = (x, b, s) => `<i style="left:${x * W}cqw;bottom:${b * W}cqw;width:${s * W}cqw;height:${s * W}cqw;background:radial-gradient(circle at 38% 30%, ${hl}, ${c} 72%)"></i>`;
        h += `<div class="cloud" style="top:${r(0, 26)}%;width:${W}cqw;height:${W * 0.55}cqw;animation-duration:${r(d * 0.7, d * 1.3)}s;animation-delay:-${r(0, d * 1.3)}s"><i style="left:0;bottom:0;width:${W}cqw;height:${W * 0.3}cqw;border-radius:${W}cqw;background:linear-gradient(${hl}, ${c})"></i>${p(0.08, 0.06, 0.38)}${p(0.3, 0.12, 0.5)}${p(0.62, 0.05, 0.32)}</div>`;
      }
    };
    const rain = (n) => { for (let i = 0; i < n; i++) h += `<div class="drop" style="left:${r(0, 104)}%;animation-duration:${r(0.55, 1.05)}s;animation-delay:-${r(0, 2)}s"></div>`; };
    const snow = (n) => { for (let i = 0; i < n; i++) h += `<div class="flake" style="left:${r(0, 100)}%;animation-duration:${r(5, 10)}s;animation-delay:-${r(0, 10)}s"></div>`; };
    const grey = "rgba(120,128,155,.5)";
    if (m === "sunny") h += '<div class="sunglow"></div>';
    else if (m === "partlycloudy") { h += '<div class="sunglow"></div>'; clouds(3, "rgba(255,255,255,.85)"); }
    else if (m === "cloudy") clouds(6, "rgba(150,156,180,.5)");
    else if (m === "fog") {
      h += '<div class="sunglow" style="opacity:.55"></div>';
      clouds(4, "rgba(215,218,230,.7)", 110);
      for (let i = 0; i < 6; i++) v += `<div class="band" style="top:${i * 17 + r(-4, 4)}%;animation-duration:${r(14, 24)}s;animation-delay:-${r(0, 20)}s"></div>`;
    }
    else if (m === "windy" || m === "windy-variant") clouds(5, "rgba(170,176,200,.5)", 25);
    else if (m === "rainy") { clouds(4, grey); rain(50); }
    else if (m === "pouring" || m === "hail") { clouds(6, "rgba(100,108,135,.6)"); rain(95); }
    else if (m === "lightning") { clouds(6, "rgba(90,96,125,.6)"); h += '<div class="flash"></div>'; }
    else if (m === "lightning-rainy") { clouds(6, "rgba(90,96,125,.6)"); rain(70); h += '<div class="flash"></div>'; }
    else if (m === "snowy") { clouds(3, grey); snow(45); }
    else if (m === "snowy-rainy") { clouds(4, grey); rain(25); snow(22); }
    else if (m === "clear-night") { for (let i = 0; i < 35; i++) h += `<div class="star" style="left:${r(0, 100)}%;top:${r(0, 80)}%;animation-delay:-${r(0, 3)}s"></div>`; }
    const sky = this.shadowRoot.getElementById("sky");
    if (sky) sky.innerHTML = h;
    const veil = this.shadowRoot.getElementById("veil");
    if (veil) veil.innerHTML = v;
    const wrap = this.shadowRoot.querySelector(".wrap");
    if (wrap) wrap.classList.toggle("fog", m === "fog");
  }

  _set(id, txt) { const e = this.shadowRoot.getElementById(id); if (e && e.textContent !== txt) e.textContent = txt; }
  _html(id, h) { const e = this.shadowRoot.getElementById(id); if (e && e.innerHTML !== h) e.innerHTML = h; }
  _flow(id, active, w) {
    const g = this.shadowRoot.getElementById(id);
    if (!g) return;
    g.classList.toggle("on", !!active);
    const d = this._dur(w);
    g.querySelectorAll("path.dots").forEach((p) => { if (p.style.animationDuration !== d) p.style.animationDuration = d; });
  }

  _update() {
    if (!this._hass || !this._built) return;
    const c = this._config, h = this._hass;
    const pv = this._num(c.pv);
    const grid = this._num(c.grid);
    const load = this._num(c.load);
    const soc = this._num(c.battery_soc);
    let chg = this._num(c.battery_charge), dis = this._num(c.battery_discharge);
    if (chg === null && dis === null && c.battery_power) {
      const bp = this._num(c.battery_power) || 0;
      chg = bp < 0 ? -bp : 0; dis = bp > 0 ? bp : 0;
    }
    chg = chg || 0; dis = dis || 0;
    const TH = 15;

    // Meteo
    const w = c.weather && h.states[c.weather];
    let t = this._num(c.temperature);
    if (t === null && w) t = parseFloat(w.attributes.temperature);
    this._set("temp", t === null || isNaN(t) ? "—" : `${t.toFixed(1).replace(".", ",")}°`);
    if (t !== null && !isNaN(t)) {
      const th = Math.max(2, Math.min(32, ((t + 5) / 40) * 32));
      const tf = this.shadowRoot.getElementById("th-fill");
      tf.setAttribute("y", String(38 - th)); tf.setAttribute("height", String(th));
      const tc = t < 10 ? "#4dabf7" : (t < 25 ? "#ffa94d" : "#ff6b6b");
      tf.setAttribute("fill", tc); this.shadowRoot.getElementById("th-bulb").setAttribute("fill", tc);
      const gelo = t < 5;
      this.shadowRoot.querySelector(".therm").classList.toggle("ice", gelo);
      this.shadowRoot.getElementById("th-ice-top").style.display = gelo ? "" : "none";
    }
    const ws = this._num(c.wind_speed);
    const wu = (c.wind_speed && h.states[c.wind_speed] && h.states[c.wind_speed].attributes.unit_of_measurement) || "km/h";
    this._set("wind-v", ws === null ? "—" : `${(Math.round(ws * 10) / 10).toString().replace(".", ",")} ${wu}`);
    let wdTxt = "vento";
    if (c.wind_direction && h.states[c.wind_direction]) {
      const ds = h.states[c.wind_direction].state, dn = parseFloat(ds);
      const card = isNaN(dn) ? ds : ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(dn / 45) % 8];
      if (card && !["unknown", "unavailable"].includes(card)) wdTxt = `vento da ${card}`;
      const wa = this.shadowRoot.getElementById("w-arrow");
      if (wa && !isNaN(dn)) wa.setAttribute("transform", `rotate(${dn + 180} 10 10)`);
    }
    this._set("wind-d", wdTxt);
    const rot = this.shadowRoot.getElementById("rotor");
    const kmh = ws === null ? 0 : (wu === "m/s" ? ws * 3.6 : ws);
    if (kmh < 1) { rot.style.animationPlayState = "paused"; }
    else { rot.style.animationPlayState = "running"; const dur = Math.max(0.3, 6 / (1 + kmh / 5)).toFixed(2) + "s"; if (rot.style.animationDuration !== dur) rot.style.animationDuration = dur; }
    this._set("cond", w ? (CE_METEO[w.state] || w.state) : "");
    const skyMode = w ? w.state : "";
    if (skyMode !== this._skyMode) { this._skyMode = skyMode; this._drawSky(skyMode); }

    // Sole
    const notte = h.states["sun.sun"] && h.states["sun.sun"].state === "below_horizon" && (pv || 0) < TH;
    const orb = this.shadowRoot.getElementById("sun-orb");
    orb.setAttribute("fill", notte ? "url(#moonG)" : "url(#sunG)");
    orb.classList.toggle("on", (pv || 0) >= TH);
    this.shadowRoot.getElementById("sun-halo").style.opacity = (pv || 0) >= TH ? 1 : 0.25;
    const [pvN, pvU] = this._fmtBig(pv);
    this._html("sole-v", `${pvN}<small>${pvU}</small>`);
    this._set("sole-c", notte ? "LUNA" : "SOLE");
    const oggi = this._num(c.daily_production);
    this._set("prod-oggi", oggi === null ? "—" : `${oggi.toFixed(1).replace(".", ",")} kWh`);

    // Rete
    const gn = String(c.grid_name);
    this._set("rete-c", gn ? `Rete ${gn}` : "Rete");
    this._set("casa-en-c", gn || "Rete");
    this._set("rete-v", this._fmt(grid));
    this._set("rete-s", (grid || 0) >= TH ? `casa su ${gn || "rete"}` : "non in uso");

    // Euro: quanto costa la rete e quanto risparmia il fotovoltaico, adesso
    const price = c.price_entity ? this._num(c.price_entity) : (c.price !== undefined ? parseFloat(c.price) : null);
    const mg = this.shadowRoot.getElementById("m-grid"), ms = this.shadowRoot.getElementById("m-sun");
    if (price !== null && !isNaN(price)) {
      const cur = CE_ESC(c.currency || "€"), m = (v) => `${v.toFixed(2).replace(".", ",")} ${cur}`;
      const onGrid = (grid || 0) >= TH;
      const gTot = c.grid_cost_total ? this._num(c.grid_cost_total) : null;
      const sTot = c.savings_total ? this._num(c.savings_total) : null;
      mg.classList.toggle("on", onGrid || gTot !== null);
      this._html("m-grid", `spesa ${m((grid || 0) / 1000 * price)}/h${gTot !== null ? `<small>oggi ${m(gTot)}</small>` : ""}`);
      const sRate = onGrid ? 0 : Math.max(0, load || 0) / 1000 * price;
      ms.classList.toggle("on", sRate > 0 || sTot !== null);
      this._html("m-sun", `risparmio +${m(sRate)}/h${sTot !== null ? `<small>${m(sTot)}</small>` : ""}`);
    } else { mg.classList.remove("on"); ms.classList.remove("on"); }

    // Batteria
    this._set("bat-soc", soc === null ? "—" : `${Math.round(soc)}%`);
    if (this._tkO) {
      const tch = chg >= TH, tdi = !tch && dis >= TH;
      const tst = typeof c.shutdown_soc === "number" ? c.shutdown_soc : this._num(c.shutdown_soc);
      tscTankSet(this, soc, tch ? "chg" : tdi ? "dis" : "idle", tscTankLvl(soc, tdi && soc !== null && tst !== null && soc <= tst + 10));
    } else {
    const fill = this.shadowRoot.getElementById("bat-fill");
    const hgt = Math.max(0, Math.min(100, soc || 0)) * 1.08;
    fill.setAttribute("y", String(444 - hgt));
    fill.setAttribute("height", String(hgt));
    fill.setAttribute("fill", (soc || 0) <= 20 ? "url(#batR)" : "url(#batG)");
    }
    let st, bw;
    if (chg >= TH) { st = "in carica"; bw = chg; }
    else if (dis >= TH) { st = "in scarica"; bw = dis; }
    else { st = "a riposo"; bw = 0; }
    this._set("bat-v", this._fmt(bw));
    this._set("bat-st", st);
    this._set("bat-in", `→ ${this._fmt(chg)}`);
    this._set("bat-out", `← ${this._fmt(dis)}`);
    const cap = this._num(c.battery_capacity);
    this._set("bat-s", cap === null ? "" : `${cap.toString().replace(".", ",")} kWh`);
    const ctb = this.shadowRoot.getElementById("ch-box");
    if (ctb) {
      const cts = c.charge_time && h.states[c.charge_time];
      const dts = c.discharge_time && h.states[c.discharge_time];
      const scarica = !!dts && dis >= TH && !(chg >= TH);
      const box = scarica ? dts : cts;
      ctb.style.display = box ? "" : "none";
      if (box) {
        const stacco = typeof c.shutdown_soc === "number" ? c.shutdown_soc : this._num(c.shutdown_soc);
        const vicino = scarica && soc !== null && stacco !== null && soc <= stacco + 10;
        const col = scarica ? (vicino ? "#e03131" : "#e8590c") : "#2f9e44";
        ctb.style.borderColor = scarica ? (vicino ? "#ffa8a8" : "#ffc078") : "#8ce99a";
        this._set("ch-cap", scarica ? (stacco !== null ? `Stacco al ${Math.round(stacco)}%` : "Fino allo stacco") : "Carica al 100%");
        const mt = String(box.state).match(/^(.*?)\s*\((.+)\)\s*$/);
        this._set("ch-time", mt ? mt[1] : box.state);
        this._set("ch-sub", mt ? mt[2] : "");
        const ct = this.shadowRoot.getElementById("ch-time");
        if (ct) ct.style.color = col;
        const ic = this.shadowRoot.getElementById("ch-ic");
        if (ic) {
          const icona = scarica ? "mdi:battery-clock-outline" : "mdi:battery-charging-high";
          if (ic.getAttribute("icon") !== icona) ic.setAttribute("icon", icona);
          ic.style.color = col;
        }
      }
    }

    // Casa
    const fvCasa = load || 0, enCasa = grid || 0;
    const tot = (load === null && grid === null) ? null : fvCasa + enCasa;
    const [cN, cU] = this._fmtBig(tot);
    this._html("casa-v", `${cN}<small>${cU}</small>`);
    this._set("casa-fv", this._fmt(load));
    this._set("casa-en", this._fmt(grid));

    // Flussi
    this._flow("f-grid", enCasa >= TH, enCasa);
    this._flow("f-sun", (pv || 0) >= TH, pv);
    this._flow("f-charge", chg >= TH, chg);
    this._flow("f-inv", fvCasa >= TH, fvCasa);
    this._set("inv-v", this._fmt(load));
    this._flow("f-dis", dis >= TH, dis);

    // Elettrodomestici attivi
    const list = (c.appliances || [])
      .map((a) => ({ ...a, w: this._num(a.entity) }))
      .filter((a) => a.w !== null && a.w >= c.appliance_min_w)
      .sort((a, b) => b.w - a.w)
      .slice(0, c.max_appliances);
    const sumAll = (c.appliances || []).reduce((s, a) => s + Math.max(0, this._num(a.entity) || 0), 0);
    const altro = tot === null ? 0 : tot - sumAll;
    if (c.show_other !== false && altro >= 10) {
      if (list.length >= c.max_appliances) list.pop();
      list.push({ entity: "__altro", name: "Altro", icon: "mdi:dots-horizontal-circle-outline", w: altro });
    }
    const key = list.map((a) => a.entity).join("|");
    if (key !== this._appKey) {
      this._appKey = key;
      const rs = c.row_size;
      const row1 = list.slice(0, rs), row2 = list.slice(rs);
      const n = row1.length;
      const xs = row1.map((_, i) => { const sp = n > 1 ? Math.min(140, 860 / (n - 1)) : 0; return n === 1 ? 500 : 500 - (n - 1) * sp / 2 + i * sp; });
      this.shadowRoot.getElementById("f-app").innerHTML = xs.map((x) => {
        const d = `M500,470 C500,492 ${x},488 ${x},508`;
        return `<g class="app" stroke="#3b82f6"><path class="base" d="${d}"/><path class="glow" d="${d}"/><path class="dots" d="${d}"/></g>`;
      }).join("");
      const a2 = this.shadowRoot.getElementById("apps2");
      a2.innerHTML = row2.map((a) =>
        `<div class="el"><div class="ic"><ha-icon icon="${CE_ESC(a.icon || "mdi:power-plug")}"></ha-icon></div><span>${CE_ESC(a.name || (h.states[a.entity] && h.states[a.entity].attributes.friendly_name) || a.entity)}</span><b data-e="${CE_ESC(a.entity)}"></b></div>`
      ).join("");
      a2.classList.toggle("on", row2.length > 0);
      this.shadowRoot.querySelector(".wrap").classList.toggle("two", row2.length > 0);
      this.shadowRoot.getElementById("apps").innerHTML = row1.map((a, i) =>
        `<div class="el" style="left:${xs[i] / 10}%;top:85%"><div class="ic"><ha-icon icon="${CE_ESC(a.icon || "mdi:power-plug")}"></ha-icon></div><span>${CE_ESC(a.name || (h.states[a.entity] && h.states[a.entity].attributes.friendly_name) || a.entity)}</span><b data-e="${CE_ESC(a.entity)}"></b></div>`
      ).join("");
    }
    const appG = this.shadowRoot.querySelectorAll("#f-app g.app");
    list.forEach((a, i) => {
      const b = [...this.shadowRoot.querySelectorAll("b[data-e]")].find((x) => x.dataset.e === String(a.entity));
      if (b) { const t = this._fmt(a.w); if (b.textContent !== t) b.textContent = t; }
      if (appG[i]) {
        appG[i].classList.add("on");
        const d = this._dur(a.w);
        appG[i].querySelectorAll("path.dots").forEach((p) => { p.style.animationDuration = d; });
      }
    });
  }
}


// ===== 2.2.0: stili "modern" e "military" (disegno HUD), elemento interno total-solar-card-hud =====
// Niente Google Fonts. Orbitron (variabile 400-900, sottoinsieme latin, woff2 come servito da Google Fonts) è incorporato:
// Copyright 2018 The Orbitron Project Authors (https://github.com/theleagueof/orbitron), Reserved Font Name "Orbitron",
// SIL Open Font License 1.1 (vedi OFL.txt). @font-face dentro uno shadow root è ignorato: va una volta in document.head.
// Se le altre schede della famiglia hanno già caricato Orbitron (hac-font-emb / apc-font) il blocco è innocuo.
(() => { if (document.getElementById("tsc-font-orb")) return; const st = document.createElement("style"); st.id = "tsc-font-orb";
  st.textContent = "@font-face{font-family:'Orbitron';font-style:normal;font-weight:400 900;font-display:swap;src:url(data:font/woff2;base64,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) format('woff2')}";
  document.head.appendChild(st); })();
const CE_F_ORB = 'Orbitron,"Eurostile","Segoe UI",Roboto,sans-serif';
const CE_F_SANS = 'Rajdhani,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
const CE_F_STEN = '"Stencil Std",Stencil,"Arial Black",Impact,"Helvetica Neue",Arial,sans-serif';
const CE_F_MONO = '"Share Tech Mono","Courier New",ui-monospace,Menlo,Consolas,monospace';
const TSC_HUD_METEO = { "clear-night": "sereno", cloudy: "nuvoloso", exceptional: "eccezionale", fog: "nebbia", hail: "grandine", lightning: "temporale", "lightning-rainy": "temporale", partlycloudy: "poco nuvoloso", pouring: "pioggia forte", rainy: "pioggia", snowy: "neve", "snowy-rainy": "nevischio", sunny: "soleggiato", windy: "ventoso", "windy-variant": "ventoso" };
const tscHudEsc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
const TSC_HUD_G = ["DOMENICA", "LUNEDÌ", "MARTEDÌ", "MERCOLEDÌ", "GIOVEDÌ", "VENERDÌ", "SABATO"];
const TSC_HUD_M = ["GENNAIO", "FEBBRAIO", "MARZO", "APRILE", "MAGGIO", "GIUGNO", "LUGLIO", "AGOSTO", "SETTEMBRE", "OTTOBRE", "NOVEMBRE", "DICEMBRE"];

const TSC_HUD_S = {
  futuristic: {
    h: CE_F_ORB, n: CE_F_ORB, s: CE_F_SANS, sw: 600,
    tx: "#dff8ff", dim: "#86aec4", line: "#00E5FF", sun: "#FFB938", grid: "#4DA6FF", ok: "#3DFFA8", bad: "#FF4D6D", warn: "#FFB938", act: "#C77DFF",
    house: ["#0d2350", "#071230"], pan: ["#0b2a4a", "#12407a"], box: "#0a1a3a", bat: "#06142a",
    sunG: ["#FFF6C2", "#FFC13D", "#FF8A00"], sunTx: "#2a1600", sunSub: "#6b3a00", moonG: ["#f4f8ff", "#c9d6ec", "#8fa3c4"],
    glow: 3, rad: "18px", apRad: "50%", border: "#00E5FF66", dash: "1 13", cap: "round", fw: 5,
    bg: "radial-gradient(70% 60% at 0% 0%,#00E5FF1f 0%,transparent 60%),radial-gradient(60% 60% at 100% 100%,#C77DFF1c 0%,transparent 60%),linear-gradient(160deg,#060d1f,#0a1530 60%,#050a18)",
    deco: "repeating-linear-gradient(0deg,#ffffff07 0 1px,transparent 1px 18px),repeating-linear-gradient(90deg,#ffffff07 0 1px,transparent 1px 18px)",
    shadow: "0 0 0 1px #00E5FF22,0 0 40px #00E5FF22,inset 0 0 60px #00E5FF0f",
  },
  military: {
    h: CE_F_STEN, n: CE_F_MONO, s: CE_F_MONO, sw: 700, t: CE_F_STEN,
    tx: "#d6ffd9", dim: "#6fa57a", line: "#4fd66e", sun: "#ffb000", grid: "#5fd3ff", ok: "#5cff7a", bad: "#ff4545", warn: "#ffb000", act: "#ffb000",
    box: "#06180c", bat: "#03120a",
    glow: 1.8, rad: "12px", apRad: "3px", border: "#151a0d", dash: "7 6", cap: "butt", fw: 3.5,
    bg: "repeating-linear-gradient(90deg,#ffffff06 0 1px,transparent 1px 4px),linear-gradient(180deg,#4b532f,#353b20 55%,#2a2f19)",
    deco: "none",
    shadow: "0 0 0 1px #000,0 10px 28px #000b,inset 0 1px 0 #ffffff22,inset 0 0 0 2px #2a2f19",
  },
};

// Stile militare: console tattica (cornice verde oliva, schermo a fosfori, radar, mirino, griglia a coordinate)
function tscHudSvgMil(P) {
  const T = (x, y, cls, size, fill, txt, extra = "") => `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" fill="${fill}" ${extra}>${txt}</text>`;
  const flow = (id, col, d) => `<g id="${id}" class="fl"><path class="track" stroke="${col}" d="${d}"/><path class="flow" stroke="${col}" filter="url(#gl)" d="${d}"/></g>`;
  const brk = (x1, y1, x2, y2, l, col, w = 2) => `<path d="M${x1} ${y1 + l}V${y1}H${x1 + l}M${x2 - l} ${y1}H${x2}V${y1 + l}M${x2} ${y2 - l}V${y2}H${x2 - l}M${x1 + l} ${y2}H${x1}V${y2 - l}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
  const panel = (tr) => `<g transform="${tr}"><rect x="10" y="-23" width="163" height="15" fill="#061a0d" stroke="${P.line}" stroke-width="1.2"/><path d="M37 -23v15M64 -23v15M91 -23v15M118 -23v15M145 -23v15M10 -15.5h163" stroke="${P.line}" stroke-opacity=".5" stroke-width="1"/></g>`;
  const seg = [559, 542.2, 525.4, 508.6, 491.8, 475, 458.2, 441.4, 424.6, 407.8].map((y, i) => `<rect id="s${i}" x="906" y="${y}" width="48" height="15" rx="1"/>`).join("");
  const screw = (x, y) => `<g transform="translate(${x} ${y})"><circle r="6.5" fill="url(#scw)" stroke="#1c2012" stroke-width="1.5"/><path d="M-4 -1.5L4 1.5" stroke="#1c2012" stroke-width="1.8"/></g>`;
  const lamp = (cx, id, txt) => `<circle cx="${cx}" cy="20" r="8.5" fill="#14170d" stroke="#6b7350" stroke-width="1.5"/><circle id="${id}" cx="${cx}" cy="20" r="5.5" fill="#1a1f12"/>${T(cx + 14, 24.5, "s", 12, "#ddd5ac", txt, 'letter-spacing="1"')}`;
  const ticks = Array.from({ length: 36 }, (_, i) => { const a = (i * 10 * Math.PI) / 180, r1 = i % 3 === 0 ? 59 : 64; return `M${(520 + r1 * Math.sin(a)).toFixed(1)} ${(120 - r1 * Math.cos(a)).toFixed(1)}L${(520 + 68 * Math.sin(a)).toFixed(1)} ${(120 - 68 * Math.cos(a)).toFixed(1)}`; }).join("");
  const L = "ABCDEFGHIJKLMNOPQRSTUVWX";
  const coords = Array.from({ length: 24 }, (_, i) => T(36 + i * 48, 722, "s", 9, P.dim, L[i], 'text-anchor="middle" opacity=".6"')).join("")
    + Array.from({ length: 14 }, (_, j) => T(23, 67 + j * 48, "s", 9, P.dim, String(j + 1).padStart(2, "0"), 'text-anchor="middle" opacity=".6"')).join("");
  return `<svg viewBox="0 0 1180 740" preserveAspectRatio="xMidYMid meet">
<defs>
 <filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${P.glow}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <filter id="gl" filterUnits="userSpaceOnUse" x="-1300" y="-900" width="3800" height="2600"><feGaussianBlur stdDeviation="${P.glow}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <radialGradient id="sunG" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${P.sun}" stop-opacity=".34"/><stop offset=".65" stop-color="${P.sun}" stop-opacity=".1"/><stop offset="1" stop-color="${P.sun}" stop-opacity="0"/></radialGradient>
 <radialGradient id="moonG" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#8fd8a0" stop-opacity=".18"/><stop offset="1" stop-color="#8fd8a0" stop-opacity="0"/></radialGradient>
 <radialGradient id="scr" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#082a16"/><stop offset=".6" stop-color="#041a0d"/><stop offset="1" stop-color="#010804"/></radialGradient>
 <radialGradient id="vig" cx="50%" cy="50%" r="72%"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
 <radialGradient id="scw" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#b3b88f"/><stop offset="1" stop-color="#4a4f33"/></radialGradient>
 <linearGradient id="swg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${P.ok}" stop-opacity="0"/><stop offset="1" stop-color="${P.ok}" stop-opacity=".5"/></linearGradient>
 <pattern id="gp" patternUnits="userSpaceOnUse" x="12" y="40" width="48" height="48"><path d="M48 0H0V48" fill="none" stroke="${P.line}" stroke-opacity=".1"/><path d="M24 22v4M22 24h4" stroke="${P.line}" stroke-opacity=".18"/></pattern>
 <pattern id="hz" patternUnits="userSpaceOnUse" width="14" height="14" patternTransform="rotate(45)"><rect width="14" height="14" fill="#d9a62e"/><rect width="7" height="14" fill="#15180e"/></pattern>
 <pattern id="hatch" patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(45)"><path d="M0 0V9" stroke="${P.line}" stroke-opacity=".11" stroke-width="2"/></pattern>
 <pattern id="sl" patternUnits="userSpaceOnUse" width="5" height="5"><rect width="5" height="1.6" fill="#000" fill-opacity=".3"/></pattern>
</defs>
<!-- cornice -->
${screw(24, 20)}${screw(1156, 20)}
<rect x="40" y="12" width="110" height="16" fill="url(#hz)" stroke="#15180e"/>
${T(166, 27, "t", 16, "#e4dcb6", "UNITÀ ENERGIA · SETTORE CASA", 'letter-spacing="2"')}
${T(560, 26, "s", 11, "#b8b08a", "MOD. SH-07", 'letter-spacing="2"')}
${lamp(790, "lamp-a", "AUTONOMO")}${lamp(915, "lamp-b", "BATTERIA")}${lamp(1040, "lamp-r", "RETE")}
<rect x="1096" y="12" width="44" height="16" fill="url(#hz)" stroke="#15180e"/>
<!-- schermo -->
<rect x="12" y="40" width="1156" height="688" rx="10" fill="url(#scr)"/>
<rect x="12" y="40" width="1156" height="688" rx="10" fill="url(#gp)"/>
${coords}
${T(46, 62, "h", 10, P.dim, "ORA LOCALE", 'letter-spacing="3"')}
${T(44, 108, "n big", 58, P.tx, "--:--", 'id="clk" filter="url(#g)"')}
${T(46, 134, "h", 13, P.dim, "", 'id="dat" letter-spacing="3"')}

${brk(930, 54, 1152, 190, 14, P.line, 2)}
<rect x="947" y="64" width="12" height="30" rx="2" fill="none" stroke="${P.line}" stroke-width="1.5"/>
<path d="M962 70h4M962 76h4M962 82h4M962 88h4" stroke="${P.line}" stroke-opacity=".7"/>
<rect id="thf" x="950" y="70" width="6" height="18" fill="${P.ok}"/><rect x="950" y="88" width="6" height="3" fill="${P.ok}"/>
${T(1140, 100, "n", 44, P.tx, "—", 'text-anchor="end" id="tmp"')}
${T(1140, 124, "h", 12, P.dim, "", 'text-anchor="end" letter-spacing="2" id="cnd"')}
<circle cx="972" cy="158" r="22" fill="#021309" stroke="${P.line}" stroke-opacity=".7"/>
<path d="M972 136v5M972 175v5M950 158h5M989 158h5" stroke="${P.line}"/>
${T(972, 133, "s", 9, P.line, "N", 'text-anchor="middle"')}
<g transform="translate(972,158)"><g id="wa" stroke="${P.act}" stroke-width="2.5" fill="none" filter="url(#g)"><path d="M0 14V-14M-7 -6L0 -14L7 -6"/></g></g>
${T(1140, 160, "n b", 17, P.tx, "—", 'text-anchor="end" id="wv"')}
${T(1140, 180, "h", 11, P.dim, "VENTO", 'text-anchor="end" letter-spacing="2" id="wd"')}

<path class="track" stroke="${P.grid}" d="M182 258C282 258 300 471 370 471" style="opacity:.1"/>
${flow("f-grid", P.grid, "M182 258C282 258 300 471 370 471")}
${flow("f-sun", P.sun, "M494 186L456 246M546 186L584 246")}
${flow("f-pv", P.sun, "M664 300C760 300 790 350 790 428")}
${flow("f-inv", P.line, "M733 471L673 471")}
${flow("f-charge", P.ok, "M847 455L898 455")}
${flow("f-dis", P.warn, "M898 490L847 490")}
<path id="bus" fill="none" stroke="${P.line}" stroke-width="2" opacity=".35" d=""/>
<g id="f-app" class="fl"><path class="flow" stroke="${P.line}" filter="url(#gl)" d=""/></g>

<!-- radar (sole) -->
<circle cx="520" cy="120" r="73" fill="none" stroke="${P.line}" stroke-opacity=".3" stroke-dasharray="2 4"/>
<circle cx="520" cy="120" r="68" fill="#021309" stroke="${P.line}" stroke-width="2"/>
<circle id="orb" cx="520" cy="120" r="66" fill="url(#sunG)"/>
<g stroke="${P.line}" stroke-opacity=".35" fill="none"><circle cx="520" cy="120" r="45"/><circle cx="520" cy="120" r="22"/><path d="M452 120H588M520 52V188"/></g>
<path d="${ticks}" stroke="${P.line}" stroke-width="1.5" opacity=".85"/>
<g class="sweep"><path d="M520 120L471.92 71.92A68 68 0 0 1 520 52Z" fill="url(#swg)"/><path d="M520 120V52" stroke="${P.ok}" stroke-width="2" filter="url(#g)"/></g>
${T(440, 70, "s", 10, P.dim, "SCANSIONE FV", 'text-anchor="end" letter-spacing="1"')}
${T(600, 70, "s", 10, P.dim, "AZ 360°", 'letter-spacing="1"')}
<rect x="466" y="98" width="108" height="60" rx="3" fill="#021309" fill-opacity=".85" stroke="${P.line}" stroke-opacity=".5"/>
<text x="520" y="130" text-anchor="middle" class="n" font-size="30" fill="${P.tx}"><tspan id="sv-n">—</tspan><tspan id="sv-u" font-size="13" dx="3"></tspan></text>
${T(520, 150, "h", 10, P.sun, "SOLE", 'text-anchor="middle" letter-spacing="3" id="sc"')}

<!-- rete -->
${brk(70, 180, 230, 400, 14, P.grid, 2)}
<g stroke="${P.grid}" stroke-width="2.5" fill="none" stroke-linecap="square" filter="url(#g)"><path d="M150 196V206M150 206L130 292M150 206L170 292M124 228H176M132 246H168M137 266H163M138 246L162 266M162 246L138 266"/></g>
<g fill="${P.grid}"><circle cx="124" cy="231" r="3"/><circle cx="176" cy="231" r="3"/></g>
${T(150, 326, "h", 13, P.grid, "RETE", 'text-anchor="middle" letter-spacing="3" id="gc"')}
${T(150, 366, "n", 32, P.tx, "—", 'text-anchor="middle" id="gv"')}
${T(150, 389, "s", 13, P.dim, "", 'text-anchor="middle" letter-spacing="2" id="gs"')}
<g id="mg"><rect x="72" y="420" width="156" height="56" rx="2" fill="${P.bad}14" stroke="${P.bad}" stroke-width="1.5"/>
${T(150, 444, "n b", 13, P.bad, "", 'text-anchor="middle" id="mg1"')}${T(150, 465, "s", 13, P.bad, "", 'text-anchor="middle" letter-spacing="2" id="mg2" opacity=".85"')}</g>

<!-- stato -->
<rect id="stamp-r" x="66" y="540" width="168" height="74" rx="2" fill="#021309" fill-opacity=".7" stroke="${P.ok}" stroke-width="2"/>
<path id="stamp-r2" d="M74 557H226" stroke="${P.ok}" stroke-opacity=".5"/>
${T(150, 552, "h", 10, P.dim, "STATO · QUADRANTE 07", 'text-anchor="middle" letter-spacing="2"')}
${T(150, 592, "t", 20, P.ok, "AUTONOMO", 'text-anchor="middle" id="stamp-t" letter-spacing="2" filter="url(#g)"')}
${T(150, 607, "s", 9, P.dim, "FONTE PRIMARIA", 'text-anchor="middle" letter-spacing="2"')}

<!-- casa -->
<path d="M520 215L670 320V590H370V320Z" fill="#03150a" fill-opacity=".92" stroke="${P.line}" stroke-width="2.5" stroke-linejoin="miter"/>
<path d="M520 215L670 320V590H370V320Z" fill="url(#hatch)"/>
<path d="M520 231L656 326V576H384V326Z" fill="none" stroke="${P.line}" stroke-opacity=".3" stroke-dasharray="6 5"/>
${panel("translate(370,320) rotate(-35)")}${panel("translate(520,215) rotate(35)")}
${brk(348, 198, 692, 606, 26, P.act, 2.5)}
<path d="M334 403h22M684 403h22" stroke="${P.act}" stroke-width="2"/>
${T(352, 192, "s", 10, P.act, "TGT-01 · CASA", 'letter-spacing="2"')}
${T(688, 192, "s blink", 10, P.act, "AGGANCIATO", 'text-anchor="end" letter-spacing="2"')}
${T(520, 372, "h", 15, P.dim, "CARICO CASA", 'text-anchor="middle" letter-spacing="4"')}
<text x="520" y="462" text-anchor="middle" class="n big" font-size="84" fill="${P.tx}" filter="url(#g)"><tspan id="hv-n">—</tspan><tspan id="hv-u" font-size="24" fill="${P.dim}" dx="6"></tspan></text>
<line x1="400" y1="505" x2="640" y2="505" stroke="${P.line}" stroke-opacity=".35" stroke-dasharray="4 4"/>
${T(400, 533, "h", 11, P.sun, "INVERTER", 'letter-spacing="2"')}
${T(400, 565, "n", 22, P.tx, "—", 'id="hfv"')}
${T(640, 533, "h", 11, P.grid, "RETE", 'text-anchor="end" letter-spacing="2" id="hen-c"')}
${T(640, 565, "n", 22, P.tx, "—", 'text-anchor="end" id="hen"')}

<g id="ms"><rect x="800" y="236" width="176" height="56" rx="2" fill="${P.ok}14" stroke="${P.ok}" stroke-width="1.5"/>
${T(888, 260, "n b", 12.5, P.ok, "", 'text-anchor="middle" id="ms1"')}${T(888, 281, "s", 13, P.ok, "", 'text-anchor="middle" letter-spacing="2" id="ms2" opacity=".85"')}</g>

<!-- inverter -->
<g stroke="${P.line}" stroke-opacity=".7" stroke-width="2"><path d="M757 422v8M779 422v8M801 422v8M823 422v8M757 512v8M779 512v8M801 512v8M823 512v8"/></g>
<rect x="735" y="430" width="110" height="82" rx="3" fill="#0a1d10" stroke="${P.line}" stroke-width="2"/>
<path d="M747 440h86M747 446h86" stroke="${P.line}" stroke-opacity=".4" stroke-dasharray="5 3"/>
<rect x="745" y="455" width="90" height="38" rx="2" fill="#021309" stroke="${P.line}" stroke-opacity=".55"/>
${T(790, 481, "n b", 19, P.tx, "—", 'text-anchor="middle" id="iv"')}
<circle cx="747" cy="503" r="2.6" fill="${P.ok}" class="blink"/>
${T(833, 506, "s", 8, P.dim, "PWR", 'text-anchor="end"')}
${T(790, 542, "h", 11, P.dim, "INVERTER · 01", 'text-anchor="middle" letter-spacing="2"')}
${T(872, 445, "n b", 9.5, P.ok, "", 'text-anchor="middle" id="bin"')}
${T(872, 506, "n b", 9.5, P.warn, "", 'text-anchor="middle" id="bout"')}

<!-- batteria -->
<path d="M912 389V381H948V389" fill="none" stroke="#6b7350" stroke-width="3"/>
<rect x="918" y="389" width="24" height="11" rx="1" id="bcapr" fill="${P.ok}" opacity=".85"/>
<rect x="900" y="400" width="60" height="180" rx="4" fill="${P.bat}" stroke="${P.ok}" stroke-width="2" id="bbody"/>
<rect x="900" y="584" width="60" height="7" fill="url(#hz)"/>
${P.tank ? tscHudTank(P, true) : `<g id="segs">${seg}</g>`}
${T(930, 532, "n", 18, "#03140c", "—", 'text-anchor="middle" font-weight="900" id="bsoc"')}
${T(985, 420, "h", 13, P.dim, "BATTERIA", 'letter-spacing="3"')}
<text x="985" y="462" class="n" font-size="36" fill="${P.tx}"><tspan id="bv-n">—</tspan><tspan id="bv-u" font-size="16" fill="${P.dim}" dx="5"></tspan></text>
${T(985, 485, "h", 14, P.ok, "", 'letter-spacing="2" id="bst"')}
${T(985, 505, "s", 14, P.dim, "", 'id="bcap"')}

<g id="ch"><rect id="ch-r" x="966" y="524" width="184" height="74" rx="2" stroke-width="1.5"/>
<circle id="ch-c" cx="992" cy="561" r="14" fill="none" stroke-width="2"/>
<path id="ch-ib" d="M994 551L986 563H993L990 572L999 559H992Z"/>
<path id="ch-ic" d="M992 552V561L998 565" fill="none" stroke-width="2" stroke-linecap="round"/>
${T(1014, 546, "h", 11, P.dim, "", 'letter-spacing="2" id="ch-cap"')}
${T(1014, 571, "n b", 17, P.ok, "", 'id="ch-time"')}
${T(1014, 589, "s", 13, P.dim, "", 'id="ch-sub"')}</g>
${T(930, 618, "h", 12, P.dim, "PRODOTTO OGGI", 'text-anchor="middle" letter-spacing="2"')}
${T(930, 642, "n b", 18, P.sun, "—", 'text-anchor="middle" id="prod" filter="url(#g)"')}

<!-- vetro: righe e vignettatura -->
<rect x="12" y="40" width="1156" height="688" rx="10" fill="url(#sl)" pointer-events="none"/>
<rect x="12" y="40" width="1156" height="688" rx="10" fill="url(#vig)" pointer-events="none"/>
<rect x="12" y="40" width="1156" height="688" rx="10" fill="none" stroke="#0c1408" stroke-width="4"/>
<rect x="16" y="44" width="1148" height="680" rx="8" fill="none" stroke="${P.line}" stroke-opacity=".22"/>
</svg>`;
}

function tscHudSvg(P, mil) {
  const T = (x, y, cls, size, fill, txt, extra = "") => `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" fill="${fill}" ${extra}>${txt}</text>`;
  const panel = (tr) => `<g transform="${tr}"><rect x="10" y="-23" width="163" height="15" rx="${mil ? 1 : 2}" fill="url(#pan)" stroke="${P.line}" stroke-width="1.2" filter="url(#g)"/><path d="M37 -23v15M64 -23v15M91 -23v15M118 -23v15M145 -23v15M10 -15.5h163" stroke="${P.line}" stroke-opacity=".45" stroke-width="1"/></g>`;
  const flow = (id, col, d) => `<g id="${id}" class="fl"><path class="track" stroke="${col}" d="${d}"/><path class="flow" stroke="${col}" filter="url(#gl)" d="${d}"/></g>`;
  const seg = [559, 542.2, 525.4, 508.6, 491.8, 475, 458.2, 441.4, 424.6, 407.8].map((y, i) => `<rect id="s${i}" x="906" y="${y}" width="48" height="15" rx="${mil ? 1 : 3}"/>`).join("");
  const deco = mil
    ? `<g fill="#6b7350" stroke="#262b1a" stroke-width="2">${[[24, 24], [1156, 24], [24, 716], [1156, 716]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join("")}</g>
       <g stroke="${P.dim}" stroke-opacity=".5" stroke-width="1.5">${Array.from({ length: 19 }, (_, i) => `<path d="M${60 + i * 60} 6v${i % 5 === 0 ? 10 : 5}M${60 + i * 60} 734v-${i % 5 === 0 ? 10 : 5}"/>`).join("")}</g>
       <g id="stamp" transform="translate(150 610) rotate(-8)"><rect id="stamp-r" x="-82" y="-24" width="164" height="44" rx="3" fill="none" stroke-width="3"/><rect x="-76" y="-18" width="152" height="32" rx="2" fill="none" stroke-width="1" id="stamp-r2"/>${T(0, 6, "h", 19, P.ok, "AUTONOMO", 'text-anchor="middle" id="stamp-t" letter-spacing="2"')}</g>
       ${T(150, 660, "s", 11, P.dim, "QUADRANTE 07 · UNITÀ CASA", 'text-anchor="middle" letter-spacing="1"')}`
    : `<g stroke="${P.line}" stroke-width="2" fill="none" opacity=".8" filter="url(#g)"><path d="M14 44V14h30"/><path d="M1166 44V14h-30"/><path d="M14 696v30h30"/><path d="M1166 696v30h-30"/></g>`;
  const sunDeco = mil
    ? `<circle cx="520" cy="118" r="67" fill="none" stroke="${P.sun}" stroke-opacity=".75" stroke-width="1.5" stroke-dasharray="2 6"/>
       <circle cx="520" cy="118" r="80" fill="none" stroke="${P.line}" stroke-opacity=".35" stroke-width="1"/>
       <g stroke="${P.line}" stroke-width="2"><path d="M520 30V56M520 180V206M430 118H456M584 118H610"/></g>
       <g stroke="${P.line}" stroke-opacity=".6" stroke-width="1.5" fill="none"><path d="M452 50h-12v12M588 50h12v12M452 186h-12v-12M588 186h12v-12"/></g>`
    : `<circle cx="520" cy="118" r="78" fill="none" stroke="${P.line}" stroke-opacity=".22" stroke-width="1"/>
       <circle cx="520" cy="118" r="67" fill="none" stroke="${P.sun}" stroke-opacity=".7" stroke-width="2" stroke-dasharray="3 7"/>
       <g stroke="${P.line}" stroke-opacity=".5" stroke-width="2"><path d="M520 36v8M520 192v8M438 118h8M594 118h8"/></g>`;
  const hs = mil ? 3 : 5;
  return `<svg viewBox="0 0 1180 740" preserveAspectRatio="xMidYMid meet">
<defs>
 <filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${P.glow}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <filter id="gl" filterUnits="userSpaceOnUse" x="-1300" y="-900" width="3800" height="2600"><feGaussianBlur stdDeviation="${P.glow}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <filter id="g2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="${P.glow * 3}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <radialGradient id="sunG" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="${P.sunG[0]}"/><stop offset=".55" stop-color="${P.sunG[1]}"/><stop offset="1" stop-color="${P.sunG[2]}"/></radialGradient>
 <radialGradient id="moonG" cx="40%" cy="35%" r="65%"><stop offset="0" stop-color="${P.moonG[0]}"/><stop offset=".6" stop-color="${P.moonG[1]}"/><stop offset="1" stop-color="${P.moonG[2]}"/></radialGradient>
 <linearGradient id="house" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.house[0]}" stop-opacity=".9"/><stop offset="1" stop-color="${P.house[1]}" stop-opacity=".96"/></linearGradient>
 <linearGradient id="pan" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${P.pan[0]}"/><stop offset=".5" stop-color="${P.pan[1]}"/><stop offset="1" stop-color="${P.pan[0]}"/></linearGradient>
</defs>
${deco}
${T(40, 96, "n big", 60, P.tx, "--:--", 'id="clk" filter="url(#g)"')}
${T(43, 126, "s", 15, P.dim, "", 'id="dat" letter-spacing="3"')}
<g stroke="${P.line}" stroke-width="2" fill="none" filter="url(#g)"><rect x="971" y="50" width="9" height="36" rx="4.5"/><circle cx="975.5" cy="92" r="7.5"/></g>
<rect id="thf" x="973.5" y="70" width="4" height="18" fill="${P.line}"/><circle cx="975.5" cy="92" r="4.5" fill="${P.line}"/>
${T(1140, 90, "n", 46, P.tx, "—", 'text-anchor="end" id="tmp"')}
${T(1140, 116, "s", 14, P.dim, "", 'text-anchor="end" letter-spacing="3" id="cnd"')}
<g transform="translate(1046,150)"><g id="wa" stroke="${P.act}" stroke-width="2" fill="none" filter="url(#g)"><path d="M0 12V-12M-7 -4L0 -12L7 -4"/></g></g>
${T(1140, 152, "n b", 17, P.tx, "—", 'text-anchor="end" id="wv"')}
${T(1140, 171, "s", 12, P.dim, "VENTO", 'text-anchor="end" letter-spacing="2" id="wd"')}

<path class="track" stroke="${P.grid}" d="M182 258C282 258 300 471 370 471" style="opacity:.1"/>
${flow("f-grid", P.grid, "M182 258C282 258 300 471 370 471")}
${flow("f-sun", P.sun, "M492 170L454 246M548 170L586 246")}
${flow("f-pv", P.sun, "M664 300C760 300 790 350 790 428")}
${flow("f-inv", P.line, "M733 471L673 471")}
${flow("f-charge", P.ok, "M847 455L898 455")}
${flow("f-dis", P.warn, "M898 490L847 490")}
<path id="bus" fill="none" stroke="${P.line}" stroke-width="2" opacity=".35" d=""/>
<g id="f-app" class="fl"><path class="flow" stroke="${P.line}" filter="url(#gl)" d=""/></g>

${sunDeco}
<circle id="orb" cx="520" cy="118" r="52" fill="url(#sunG)" filter="url(#g2)"/>
<text x="520" y="126" text-anchor="middle" class="n" font-size="30" font-weight="900" fill="${P.sunTx}"><tspan id="sv-n">—</tspan><tspan id="sv-u" font-size="13" font-weight="700" dx="3"></tspan></text>
${T(520, 148, "h", 10, P.sunSub, "SOLE", `text-anchor="middle" letter-spacing="3" id="sc" font-weight="700"`)}

<g stroke="${P.grid}" stroke-width="2.5" fill="none" stroke-linecap="round" filter="url(#g)"><path d="M150 196V206M150 206L130 292M150 206L170 292M124 228H176M132 246H168M137 266H163M138 246L162 266M162 246L138 266"/></g>
<g fill="${P.grid}"><circle cx="124" cy="231" r="3"/><circle cx="176" cy="231" r="3"/></g>
${T(150, 326, "h", 12, P.dim, "RETE", `text-anchor="middle" letter-spacing="${hs - 1}" id="gc" font-weight="700"`)}
${T(150, 366, "n", 32, P.tx, "—", 'text-anchor="middle" id="gv"')}
${T(150, 389, "s", 14, P.dim, "", 'text-anchor="middle" letter-spacing="2" id="gs"')}
<g id="mg"><rect x="72" y="420" width="156" height="56" rx="${mil ? 3 : 12}" fill="${P.bad}14" stroke="${P.bad}" stroke-width="1.5" filter="url(#g)"/>
${T(150, 444, "n b", 13, P.bad, "", 'text-anchor="middle" id="mg1"')}${T(150, 465, "s", 13, P.bad, "", 'text-anchor="middle" letter-spacing="2" id="mg2" opacity=".8"')}</g>

<path d="M520 215L670 320V590H370V320Z" fill="url(#house)" stroke="${P.line}" stroke-width="2" stroke-linejoin="${mil ? "miter" : "round"}" ${mil ? "" : 'filter="url(#g)"'}/>
<path d="M520 231L656 326V576H384V326Z" fill="none" stroke="${P.line}" stroke-opacity=".18" stroke-width="1" ${mil ? 'stroke-dasharray="6 5"' : ""}/>
${mil ? `<g fill="#6b7350">${[[384, 340], [656, 340], [384, 576], [656, 576]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3"/>`).join("")}</g>` : ""}
${panel("translate(370,320) rotate(-35)")}${panel("translate(520,215) rotate(35)")}
${T(520, 372, "h", mil ? 16 : 13, P.dim, "CASA", `text-anchor="middle" letter-spacing="${hs}" font-weight="700"`)}
<text x="520" y="462" text-anchor="middle" class="n big" font-size="84" font-weight="700" fill="${P.tx}" filter="url(#g)"><tspan id="hv-n">—</tspan><tspan id="hv-u" font-size="24" font-weight="500" fill="${P.dim}" dx="6"></tspan></text>
<line x1="400" y1="505" x2="640" y2="505" stroke="${P.line}" stroke-opacity=".3"/>
${T(400, 533, "h", 10, P.sun, "INVERTER", 'letter-spacing="2" font-weight="700"')}
${T(400, 565, "n", 22, P.tx, "—", 'id="hfv"')}
${T(640, 533, "h", 10, P.grid, "RETE", 'text-anchor="end" letter-spacing="2" font-weight="700" id="hen-c"')}
${T(640, 565, "n", 22, P.tx, "—", 'text-anchor="end" id="hen"')}

<g id="ms"><rect x="800" y="236" width="176" height="56" rx="${mil ? 3 : 12}" fill="${P.ok}14" stroke="${P.ok}" stroke-width="1.5" filter="url(#g)"/>
${T(888, 260, "n b", 12.5, P.ok, "", 'text-anchor="middle" id="ms1"')}${T(888, 281, "s", 13, P.ok, "", 'text-anchor="middle" letter-spacing="2" id="ms2" opacity=".8"')}</g>

<g stroke="${P.line}" stroke-opacity=".7" stroke-width="2"><path d="M757 422v8M779 422v8M801 422v8M823 422v8M757 512v8M779 512v8M801 512v8M823 512v8"/></g>
<rect x="735" y="430" width="110" height="82" rx="${mil ? 3 : 10}" fill="${P.box}" stroke="${P.line}" stroke-width="2" filter="url(#g)"/>
<rect x="743" y="438" width="94" height="66" rx="${mil ? 2 : 6}" fill="none" stroke="${P.line}" stroke-opacity=".2"/>
${T(790, 479, "n b", 21, P.tx, "—", 'text-anchor="middle" id="iv"')}
${T(790, 542, "h", 11, P.dim, mil ? "INVERTER · 01" : "INVERTER", `text-anchor="middle" letter-spacing="${hs - 1}" font-weight="700"`)}
${T(872, 445, "n b", 9.5, P.ok, "", 'text-anchor="middle" id="bin"')}
${T(872, 506, "n b", 9.5, P.warn, "", 'text-anchor="middle" id="bout"')}

<rect x="918" y="389" width="24" height="11" rx="3" id="bcapr" fill="${P.ok}" opacity=".85"/>
<rect x="900" y="400" width="60" height="180" rx="${mil ? 4 : 12}" fill="${P.bat}" stroke="${P.ok}" stroke-width="2" filter="url(#g)" id="bbody"/>
${mil ? `<path d="M900 586h60" stroke="${P.warn}" stroke-width="6" stroke-dasharray="6 6" opacity=".8"/>` : ""}
${P.tank ? tscHudTank(P, mil) : `<g id="segs">${seg}</g>`}
${T(930, 532, "n", 18, "#03140c", "—", 'text-anchor="middle" font-weight="900" id="bsoc"')}
${T(985, 420, "h", 12, P.dim, "BATTERIA", `letter-spacing="${hs - 1}" font-weight="700"`)}
<text x="985" y="462" class="n" font-size="36" fill="${P.tx}"><tspan id="bv-n">—</tspan><tspan id="bv-u" font-size="16" fill="${P.dim}" dx="5"></tspan></text>
${T(985, 485, "s", 15, P.ok, "", 'letter-spacing="2" id="bst"')}
${T(985, 505, "s", 14, P.dim, "", 'id="bcap"')}

<g id="ch"><rect id="ch-r" x="966" y="524" width="184" height="74" rx="${mil ? 3 : 12}" stroke-width="1.5" filter="url(#g)"/>
<circle id="ch-c" cx="992" cy="561" r="14" fill="none" stroke-width="2"/>
<path id="ch-ib" d="M994 551L986 563H993L990 572L999 559H992Z"/>
<path id="ch-ic" d="M992 552V561L998 565" fill="none" stroke-width="2" stroke-linecap="round"/>
${T(1014, 546, "s", 12, P.dim, "", 'letter-spacing="2" id="ch-cap"')}
${T(1014, 571, "n b", 17, P.ok, "", 'id="ch-time"')}
${T(1014, 589, "s", 13, P.dim, "", 'id="ch-sub"')}</g>
${T(930, 616, "s", 13, P.dim, "PRODOTTO OGGI", 'text-anchor="middle" letter-spacing="1"')}
${T(930, 640, "n b", 18, P.sun, "—", 'text-anchor="middle" id="prod" filter="url(#g)"')}
</svg>`;
}

// 2.3.0: serbatoio negli stili HUD (dentro il corpo batteria 900-960 × 400-580) con targhetta scura sotto la percentuale
function tscHudTank(P, mil) {
  return `${tscTankSvg(P.tank)}<rect x="905" y="513" width="50" height="26" rx="${mil ? 2 : 7}" fill="${P.bat}" fill-opacity=".82" stroke="${P.line}" stroke-opacity=".35"/>`;
}

class TotalSolarCardHud extends HTMLElement {
  static getStubConfig() { return { pv: "sensor.pv_power", load: "sensor.load_power", grid: "sensor.grid_power", battery_soc: "sensor.battery_soc" }; }
  setConfig(config) {
    if (!config.pv || !config.load) throw new Error("Servono almeno 'pv' e 'load'");
    this._config = { style: "futuristic", appliance_min_w: 5, max_appliances: 6, appliances: [], grid_name: "", ...config };
    this._built = false;
    if (this.shadowRoot) this.shadowRoot.innerHTML = "";
    if (this._hass) { this._build(); this._update(); }
  }
  getCardSize() { return 8; }
  getGridOptions() { return { columns: "full", rows: "auto", min_rows: 6 }; }
  connectedCallback() { this._clock(); this._timer = setInterval(() => this._clock(), 15000); }
  disconnectedCallback() { clearInterval(this._timer); }
  set hass(h) { this._hass = h; if (!this._built) this._build(); this._update(); }

  _num(id) { if (!id || !this._hass) return null; const s = this._hass.states[id]; if (!s) return null; const v = parseFloat(s.state); return isNaN(v) ? null : v; }
  _pw(id) { const v = this._num(id); if (v === null) return null; const u = String(this._hass.states[id].attributes.unit_of_measurement || "").toLowerCase(); return u === "kw" ? v * 1000 : u === "mw" ? v * 1e6 : v; }
  _ok(id) { const s = id && this._hass && this._hass.states[id]; return s && !["unavailable", "unknown", ""].includes(String(s.state)) ? s : null; }
  _fmt(w) { if (w === null) return "—"; const a = Math.abs(w); return a < 1000 ? `${Math.round(a)} W` : `${(a / 1000).toFixed(1).replace(".", ",")} kW`; }
  _big(w) { if (w === null) return ["—", ""]; const a = Math.abs(w); return a < 1000 ? [`${Math.round(a)}`, "W"] : [(a / 1000).toFixed(1).replace(".", ","), "kW"]; }
  _t(id, v) { const e = this.shadowRoot.getElementById(id); if (e && e.textContent !== v) e.textContent = v; }
  _a(id, k, v) { const e = this.shadowRoot.getElementById(id); if (e && e.getAttribute(k) !== v) e.setAttribute(k, v); }
  _flow(id, on, w) {
    const g = this.shadowRoot.getElementById(id); if (!g) return;
    g.classList.toggle("on", !!on);
    const d = `${Math.max(0.45, Math.min(2.4, 2.4 - (w || 0) / 1800)).toFixed(2)}s`;
    g.querySelectorAll(".flow").forEach((p) => { if (p.style.animationDuration !== d) p.style.animationDuration = d; });
  }

  _build() {
    const mil = this._config.style === "military";
    const P0 = TSC_HUD_S[mil ? "military" : "futuristic"];
    // 2.3.0: battery_style: tank -> copia della tavolozza con la geometria del serbatoio (la tavolozza comune non cambia)
    const P = this._P = TSC_TANK_ON(this._config) ? { ...P0, tank: { x: 903, y: 403, w: 54, h: 174, r: mil ? 2 : 9, bg: P0.bat, crest: mil ? "#e9ffe9" : "#eaffff", bub: "rgba(255,255,255,.75)", tick: `${P0.line}88`, shine: mil ? .08 : .14,
      g: { G: [P0.ok, P0.ok, .95, .45], A: [P0.warn, P0.warn, .95, .45], R: [P0.bad, P0.bad, .95, .45], N: [P0.dim, P0.dim, .5, .25] } } } : P0;
    this._tkO = P.tank || null; this._tkK = null;
    this._mil = mil;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>
      :host{display:block}
      ha-card{display:block;overflow:hidden;border-radius:${P.rad};border:1px solid ${P.border};box-shadow:${P.shadow};background:${P.bg};position:relative}
      .wrap{position:relative;width:100%;aspect-ratio:1180/740;container-type:inline-size}
      .wrap:before{content:"";position:absolute;inset:0;background:${P.deco};pointer-events:none}
      .wrap>svg{position:absolute;inset:0;width:100%;height:100%}
      .n{font-family:${P.n}} .h{font-family:${P.h}} .s{font-family:${P.s};font-weight:${P.sw}} .b{font-weight:700}
      ${this._mil ? `.big{font-weight:400} .t{font-family:${P.t}}
      .sweep{transform-origin:520px 120px;animation:spin 4s linear infinite} @keyframes spin{to{transform:rotate(360deg)}}
      .blink{animation:blink 1.4s linear infinite} @keyframes blink{0%,49%{opacity:1}50%,100%{opacity:.2}}
      .scan{position:absolute;left:1.2%;right:1.2%;height:9%;top:6%;background:linear-gradient(180deg,transparent,${P.ok}0f 50%,transparent);animation:scan 9s linear infinite;pointer-events:none}
      @keyframes scan{from{top:6%}to{top:88%}}` : ""}
      .fl .flow{fill:none;stroke-linecap:${P.cap};stroke-width:${P.fw};stroke-dasharray:${P.dash};opacity:0;animation:run 1.2s linear infinite}
      .fl .track{fill:none;stroke-width:6;stroke-linecap:round;opacity:.08}
      .fl.on .flow{opacity:1} .fl.on .track{opacity:.18}
      @keyframes run{to{stroke-dashoffset:-${this._mil ? 16 : 14}}}
      #apps{position:absolute;inset:0;pointer-events:none}
      .ap{position:absolute;top:85.54%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;width:10cqw;pointer-events:auto;cursor:pointer}
      .ap .ci{width:3.73cqw;height:3.73cqw;box-sizing:border-box;border-radius:${P.apRad};border:2px solid ${P.line}99;background:${P.box};display:flex;align-items:center;justify-content:center;color:${P.tx}cc;--mdc-icon-size:2.1cqw}
      .ap .nm{font:${P.sw} 1.1cqw ${P.s};color:${P.dim};margin-top:.4cqw;white-space:nowrap;line-height:1.1;max-width:7.5cqw;overflow:hidden;text-overflow:ellipsis}
      .ap .vl{font:700 1.02cqw ${P.n};color:${P.tx};line-height:1.4}
      .ap.top .ci{border-color:${P.act};box-shadow:0 0 1.2cqw ${P.act}99;color:${P.act}}
      .ap.top .nm,.ap.top .vl{color:${P.act}}${P.tank ? TSC_TANK_CSS : ""}
    </style><ha-card><div class="wrap">${mil ? tscHudSvgMil(P) + '<div class="scan"></div>' : tscHudSvg(P, false)}<div id="apps"></div></div></ha-card>`;
    this._built = true; this._apKey = ""; this._clock();
    this.shadowRoot.getElementById("apps").addEventListener("click", (e) => {
      const el = e.target.closest(".ap"); if (!el || !el.dataset.e) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: el.dataset.e } }));
    });
  }

  _clock() {
    if (!this._built) return;
    const d = new Date();
    this._t("clk", `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
    this._t("dat", `${TSC_HUD_G[d.getDay()]} ${d.getDate()} ${TSC_HUD_M[d.getMonth()]}`);
  }

  _update() {
    if (!this._hass || !this._built) return;
    const c = this._config, h = this._hass, P = this._P, $ = (i) => this.shadowRoot.getElementById(i), TH = 15;
    const pv = this._pw(c.pv), grid = this._pw(c.grid), load = this._pw(c.load), soc = this._num(c.battery_soc);
    let chg = this._pw(c.battery_charge), dis = this._pw(c.battery_discharge);
    if (chg === null && dis === null && c.battery_power) { const bp = this._pw(c.battery_power) || 0; chg = bp < 0 ? -bp : 0; dis = bp > 0 ? bp : 0; }
    chg = chg || 0; dis = dis || 0;

    // meteo
    const w = c.weather && h.states[c.weather];
    let t = this._num(c.temperature); if (t === null && w) t = parseFloat(w.attributes.temperature);
    const tok = t !== null && !isNaN(t);
    this._t("tmp", tok ? `${t.toFixed(1).replace(".", ",")}°` : "—");
    if (tok) { const hh = Math.max(2, Math.min(18, ((t + 5) / 40) * 18)); this._a("thf", "y", String(88 - hh)); this._a("thf", "height", String(hh)); }
    this._t("cnd", w ? String((Object.prototype.hasOwnProperty.call(TSC_HUD_METEO, w.state) && TSC_HUD_METEO[w.state]) || w.state).toUpperCase() : "");
    const ws = this._num(c.wind_speed);
    const wu = (c.wind_speed && h.states[c.wind_speed] && h.states[c.wind_speed].attributes.unit_of_measurement) || "km/h";
    this._t("wv", ws === null ? "—" : `${(Math.round(ws * 10) / 10).toString().replace(".", ",")} ${wu}`);
    let wd = "VENTO";
    if (c.wind_direction && h.states[c.wind_direction]) {
      const ds = h.states[c.wind_direction].state, dn = parseFloat(ds);
      const card = isNaN(dn) ? ds : ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(dn / 45) % 8];
      if (card && !["unknown", "unavailable"].includes(card)) wd = `VENTO DA ${card}`;
      if (!isNaN(dn)) this._a("wa", "transform", `rotate(${dn + 180})`);
    }
    this._t("wd", wd);

    // sole
    const notte = h.states["sun.sun"] && h.states["sun.sun"].state === "below_horizon" && (pv || 0) < TH;
    this._a("orb", "fill", notte ? "url(#moonG)" : "url(#sunG)");
    const [pn, pu] = this._big(pv); this._t("sv-n", pn); this._t("sv-u", pu);
    this._t("sc", notte ? "LUNA" : "SOLE");
    this._flow("f-sun", (pv || 0) >= TH, pv); this._flow("f-pv", (pv || 0) >= TH, pv);
    const oggi = this._num(c.daily_production);
    this._t("prod", oggi === null ? "—" : `${oggi.toFixed(1).replace(".", ",")} kWh`);

    // rete
    const gn0 = String(c.grid_name == null ? "" : c.grid_name).toUpperCase(), gn = gn0.length > 12 ? gn0.slice(0, 11) + "…" : gn0, onGrid = (grid || 0) >= TH;
    this._t("gc", gn ? `RETE ${gn}` : "RETE"); this._t("hen-c", gn || "RETE");
    this._t("gv", this._fmt(grid)); this._t("gs", onGrid ? `CASA SU ${gn || "RETE"}` : "NON IN USO");
    this._flow("f-grid", onGrid, grid);

    // euro
    const price = c.price_entity ? this._num(c.price_entity) : (c.price !== undefined ? parseFloat(c.price) : null);
    if (price !== null && !isNaN(price)) {
      const cur = c.currency || "€", m = (v) => `${v.toFixed(2).replace(".", ",")} ${cur}`;
      const gTot = c.grid_cost_total ? this._num(c.grid_cost_total) : null, sTot = c.savings_total ? this._num(c.savings_total) : null;
      $("mg").style.display = onGrid || gTot !== null ? "" : "none";
      this._t("mg1", `SPESA ${m((grid || 0) / 1000 * price)}/h`); this._t("mg2", gTot !== null ? `OGGI ${m(gTot)}` : "");
      const sRate = onGrid ? 0 : Math.max(0, load || 0) / 1000 * price;
      $("ms").style.display = sRate > 0 || sTot !== null ? "" : "none";
      this._t("ms1", `RISPARMIO +${m(sRate)}/h`); this._t("ms2", sTot !== null ? `TOTALE ${m(sTot)}` : "");
    } else { $("mg").style.display = "none"; $("ms").style.display = "none"; }

    // batteria
    const stacco = typeof c.shutdown_soc === "number" ? c.shutdown_soc : this._num(c.shutdown_soc);
    const scarica = dis >= TH && !(chg >= TH);
    const vicino = scarica && soc !== null && stacco !== null && soc <= stacco + 10;
    const bcol = (soc !== null && soc <= 20) || vicino ? P.bad : P.ok;
    const lv = Math.max(0, Math.min(100, soc || 0)) / 10;
    if (this._tkO) {
      const tl = tscTankLvl(soc, vicino), tc = { G: P.ok, A: P.warn, R: P.bad, N: P.dim }[tl];
      tscTankSet(this, soc, chg >= TH ? "chg" : scarica ? "dis" : "idle", tl);
      this._a("bbody", "stroke", tc); this._a("bcapr", "fill", tc);
      this._t("bsoc", soc === null ? "—" : `${Math.round(soc)}%`); this._a("bsoc", "fill", P.tx);
    } else {
    for (let i = 0; i < 10; i++) {
      const s = $(`s${i}`); const full = i < Math.floor(lv), part = !full && i < lv;
      s.setAttribute("fill", full || part ? bcol : "none"); s.setAttribute("stroke", full || part ? "none" : bcol);
      s.setAttribute("opacity", full ? "1" : part ? ".45" : ".25");
    }
    this._a("bbody", "stroke", bcol); this._a("bcapr", "fill", bcol);
    this._t("bsoc", soc === null ? "—" : `${Math.round(soc)}%`);
    this._a("bsoc", "fill", lv >= 3 ? "#03140c" : P.tx);
    }
    let st, bw; if (chg >= TH) { st = "IN CARICA"; bw = chg; } else if (dis >= TH) { st = "IN SCARICA"; bw = dis; } else { st = "A RIPOSO"; bw = 0; }
    const [bn, bu] = this._big(bw); this._t("bv-n", bn); this._t("bv-u", bu);
    this._t("bst", st); this._a("bst", "fill", chg >= TH ? P.ok : dis >= TH ? P.warn : P.dim);
    const cap = this._num(c.battery_capacity); this._t("bcap", cap === null ? "" : `${cap.toString().replace(".", ",")} kWh`);
    this._t("bin", chg >= TH ? `→ ${this._fmt(chg)}` : ""); this._t("bout", dis >= TH ? `← ${this._fmt(dis)}` : "");
    this._flow("f-charge", chg >= TH, chg); this._flow("f-dis", dis >= TH, dis);
    const cts = this._ok(c.charge_time), dts = this._ok(c.discharge_time);
    const box = scarica && dts ? dts : (chg >= TH || !dts ? cts : null);
    $("ch").style.display = box ? "" : "none";
    if (box) {
      const sc = scarica && box === dts, col = sc ? (vicino ? P.bad : P.warn) : P.ok;
      this._a("ch-r", "fill", `${col}12`); this._a("ch-r", "stroke", col); this._a("ch-c", "stroke", col);
      this._a("ch-ib", "fill", col); this._a("ch-ic", "stroke", col);
      $("ch-ib").style.display = sc ? "none" : ""; $("ch-ic").style.display = sc ? "" : "none";
      this._t("ch-cap", sc ? (stacco !== null ? `STACCO AL ${Math.round(stacco)}%` : "FINO ALLO STACCO") : "CARICA AL 100%");
      const mt = String(box.state).match(/^(.*?)\s*\((.+)\)\s*$/);
      this._t("ch-time", mt ? mt[1] : String(box.state)); this._t("ch-sub", mt ? mt[2] : ""); this._a("ch-time", "fill", col);
    }

    // casa e inverter
    const tot = load === null && grid === null ? null : (load || 0) + (grid || 0);
    const [hn, hu] = this._big(tot); this._t("hv-n", hn); this._t("hv-u", hu);
    this._t("hfv", this._fmt(load)); this._t("hen", this._fmt(grid)); this._t("iv", this._fmt(load));
    this._flow("f-inv", (load || 0) >= TH, load);

    // stato e spie (militare)
    if (this._mil) {
      const mode = onGrid ? 2 : (pv || 0) >= TH ? 0 : 1, cols = [P.ok, P.warn, P.bad];
      const txt = ["AUTONOMO", "A BATTERIA", "SU RETE"][mode], col = cols[mode];
      this._t("stamp-t", txt); this._a("stamp-t", "fill", col); this._a("stamp-r", "stroke", col); this._a("stamp-r2", "stroke", col);
      ["lamp-a", "lamp-b", "lamp-r"].forEach((id, i) => { this._a(id, "fill", i === mode ? cols[i] : "#1a1f12"); this._a(id, "filter", i === mode ? "url(#g)" : "none"); });
    }

    // elettrodomestici
    const list = (c.appliances || []).map((a) => ({ ...a, w: this._pw(a.entity) })).filter((a) => a.w !== null && a.w >= c.appliance_min_w).sort((a, b) => b.w - a.w).slice(0, Math.min(c.max_appliances, c.show_other !== false ? 10 : 11)); // max 11 caselle (con "Altro") stanno nella scheda
    const sum = list.reduce((s, a) => s + a.w, 0), rest = (tot || 0) - sum;
    if (c.show_other !== false && rest >= Math.max(c.appliance_min_w, 20)) list.push({ name: "Altro", icon: "mdi:dots-horizontal", w: rest });
    const key = list.map((a) => `${a.name}|${this._fmt(a.w)}`).join(";");
    if (key !== this._apKey) {
      this._apKey = key;
      const n = list.length, xs = list.map((_, i) => 520 + (i - (n - 1) / 2) * 88);
      $("apps").innerHTML = list.map((a, i) => `<div class="ap${i === 0 && a.name !== "Altro" ? " top" : ""}" data-e="${tscHudEsc(a.entity)}" style="left:${(xs[i] / 11.8).toFixed(3)}%"><div class="ci"><ha-icon icon="${tscHudEsc(a.icon || "mdi:flash")}"></ha-icon></div><div class="nm">${tscHudEsc(a.name)}</div><div class="vl">${this._fmt(a.w)}</div></div>`).join("");
      this._a("bus", "d", n ? `M${xs[0]} 622H${xs[n - 1]}${xs.map((x) => `M${x} 622V632`).join("")}M520 592V622` : "");
      $("f-app").querySelector(".flow").setAttribute("d", n ? `M520 592V622H${xs[0]}V631` : "");
    }
    this._flow("f-app", list.length > 0, list[0] ? list[0].w : 0);
  }
}

if (!customElements.get("total-solar-card-hud")) customElements.define("total-solar-card-hud", TotalSolarCardHud);

if (!customElements.get("total-solar-card")) {
  customElements.define("total-solar-card", TotalSolarCard);
  console.info(`%c TOTAL-SOLAR-CARD %c ${CE_VERSION} `, "background:#ff922b;color:#fff", "background:#3b82f6;color:#fff");
}
// Vecchio nome (fino alla 1.2.0): alias, solo se nessun altro file l'ha già definito.
// Serve una sottoclasse: la stessa classe non si può registrare con due nomi.
if (!customElements.get("casa-energia-card")) {
  customElements.define("casa-energia-card", class CasaEnergiaCard extends TotalSolarCard {});
}
// Una sola voce nel selettore delle schede, col nome nuovo.
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c && c.type === "total-solar-card")) {
  window.customCards.push({
    type: "total-solar-card",
    name: "Total Solar Card",
    description: "Animated energy flow: sun, grid, battery and house, with live weather and running appliances. Styles: classic, modern, military",
    documentationURL: "https://github.com/airox2001/total-solar-card",
  });
}
