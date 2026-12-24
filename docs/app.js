import { Board, FILTER, DONGLE, isBoard, isDongle, copy, same, equal, KbError, PER_LAYER } from "./protocol.js";
import { KEYS, GROUPS, MODS, layerCodes, split, join, isPlain, label, factory, macrosIn, macrosOut } from "./keys.js";
import { BluetoothDevice, running, arrives, launch, denied } from "./bluetooth.js";
import { TEXT } from "./i18n.js";
import { GROUPS as FX, OWN_COLORS, HEIGHT, paint } from "./effects.js";
import { W, place, put } from "./photo.js";
import { DemoDevice } from "./demo.js";
import { FIRMWARE, version } from "./flash.js";

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== "list" ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat(Infinity).filter((x) => x != null && x !== false)); return e; };
let lang = (navigator.language || "vi").startsWith("vi") ? "vi" : "en";
const t = (key, n) => (TEXT[lang][key] ?? key).replace("{n}", n);

let board = null, have = null, want = null, demo = false, busy = false, finding = false, installed;   // installed: firmware version, null = older than 1.1.0, undefined = unknown
let section = "keys", layer = 0, chosen = KEYS[0].at, group = "chars", texts = [], macroError = null, message = ["", 0];

const say = (key, warn) => { message = [key, warn]; $("status").textContent = key ? t(key) : ""; $("status").classList.toggle("warn", !!warn); };
const dirty = () => !!want && (!same(have, want) || have.light.brightness !== want.light.brightness || !!macroError);
const fail = (e) => { console.error(e); say(e instanceof KbError && TEXT.en[e.code] ? e.code : "err_lost", true); };

const readyText = () => demo ? "demoOn" : board.device.bluetooth ? "readyBt" : isDongle(board.device) ? "readyDongle" : "ready";
const boards = (list) => list.filter(isBoard).sort((a, b) => isDongle(a) - isDongle(b));   // the cable first, it is faster

// ---- address ----------------------------------------------------------------
// #/keys, #/keys/2 (layer), #/macros, #/light, #/features, #/firmware; #/demo/... is the same with the pretend keyboard.
const SECTIONS = ["keys", "macros", "light", "features", "firmware"];
function address() {
  const p = location.hash.replace(/^#\/?/, "").split("/"), pretend = p[0] === "demo"; if (pretend) p.shift();
  return { pretend, section: SECTIONS.includes(p[0]) ? p[0] : "keys", layer: p[0] === "keys" && /^\d+$/.test(p[1] ?? "") ? +p[1] : 0 };
}
const path = (s = section, l = layer) => `#/${demo ? "demo/" : ""}${s}${s === "keys" && l ? "/" + l : ""}`;
const go = (s, l) => { if (path(s, l) !== location.hash) location.hash = path(s, l); };
function route() {
  const a = address(); section = a.section; if (section === "keys") layer = Math.min(a.layer, (want?.info.layers ?? 32) - 1);
  if (a.pretend && !board) return start(new DemoDevice(), true);
  if (!a.pretend && demo && board) { board.close().catch(() => {}); board = null; demo = false; gone(); say(""); }   // back from the demo to the first page
  if (want) settle(); draw();
}
const settle = () => { if (path() !== location.hash) history.replaceState(null, "", path()); };   // the address always tells what is shown
addEventListener("hashchange", route);

// ---- connection -------------------------------------------------------------
/** Reads the keyboard and shows it. Returns what went wrong, or null. */
async function start(device, isDemo) { off = false;
  if (busy) return null; let error = null; busy = true; say(device.bluetooth ? "readingBt" : "reading"); lock();
  const hint = device.bluetooth && setTimeout(() => say("bt_wait"), 4000); device.addEventListener("inputreport", () => { clearTimeout(hint); if (message[0] === "bt_wait") say("readingBt"); }, { once: true });
  try {
    if (board) await board.close().catch(() => {});
    board = new Board(device); demo = isDemo;
    try { await board.open(); } catch { throw new KbError("err_open"); }
    take(await board.readAll()); installed = demo ? FIRMWARE.version : await version(board).catch(() => undefined); say(readyText());
    $("welcome").hidden = true; $("app").hidden = false;
    layer = Math.min(layer, want.info.layers - 1); settle();
  } catch (e) { board?.close().catch(() => {}); board = null; gone(); fail(error = e.code === "err_silent" && isDongle(device) ? new KbError("err_dongle") : e); }
  clearTimeout(hint);
  busy = false; draw(); return error;
}
function take(state) { have = state; want = copy(state); texts = macrosOut(state.macros, state.info.macros); macroError = null; }
function gone() { have = want = null; $("welcome").hidden = false; $("app").hidden = true; }
// Whether the Bluetooth program is installed cannot be asked, so the browser remembers having seen it. Only this is stored, no settings.
const SEEN = "m87-bluetooth", program = { get seen() { try { return !!localStorage[SEEN]; } catch { return false; } }, set seen(v) { try { v ? localStorage[SEEN] = 1 : delete localStorage[SEEN]; } catch { /* storage is off */ } } };
const wake = () => { launch(); return arrives(12000); };
const overBluetooth = () => { program.seen = true; return start(new BluetoothDevice(undefined, wake), false); };
async function bluetooth(click) {
  say("bt_look");
  if (!await running(click ? 400 : 1500)) {   // short: Chrome starts a program only soon after a click
    if (!click) return new KbError("bt_helper");
    launch(); say("bt_open"); if (!await arrives(15000)) { program.seen = false; return new KbError(await denied() ? "bt_denied" : "bt_helper"); }
  }
  return overBluetooth();
}
/** Finds out by itself how the keyboard is connected: cable, dongle, Bluetooth. click: started by the user, so the browser may be asked to show something. */
async function find(click) {
  if (busy || finding) return; finding = true; $("pick").hidden = true; let error = null;
  try {
    for (const d of boards(await navigator.hid?.getDevices() ?? [])) if (!(error = await start(d, false))) return;
    if (program.seen) { const e = await bluetooth(click); if (!e) return; error ??= e; }
    if (error && (click || !["bt_helper", "bt_none"].includes(error.code))) fail(error); else say(navigator.hid ? "" : "nohid", !navigator.hid);
    if (!click) return;
    if (error?.code === "bt_helper" || error?.code === "bt_denied") return setup();
    if (navigator.hid && (!error || error.code === "bt_none") && navigator.userActivation?.isActive !== false) return await pick(error);
    $("pick").hidden = !navigator.hid;
  } finally { finding = false; draw(); }
}
/** The browser's own list, needed once for each cable or dongle. */
async function pick(error) {
  let list; try { list = await navigator.hid.requestDevice({ filters: [FILTER, DONGLE] }); } catch { $("pick").hidden = false; return; }
  const d = boards(list)[0]; if (d) return start(d, false); $("pick").hidden = false; if (!want) error ? fail(error) : say("needCable", true);
}
/** Shows how to install the Bluetooth program and connects as soon as it runs. */
let watching = false;
async function setup() {
  $("bthelp").hidden = false; if (watching) return; watching = true;
  const over = () => !!want || $("bthelp").hidden, found = await arrives(1800000, { each: 60000, pause: 1500, stop: over }); watching = false;
  if (found && !over() && !busy && !finding) overBluetooth();
}
let off = false;                                                         // the user let the keyboard go: wait for Connect
async function disconnect() {
  if (busy || dirty() && !confirm(t("leave"))) return;
  if (dirty()) await discard();
  off = true; await board?.close().catch(() => {}); board = null; gone(); say(""); draw();
}
async function save() {
  if (busy || macroError || !dirty()) return; busy = true; say("saving"); lock();
  try { take(await board.save(have, want)); say("saved"); }
  catch (e) { if (e.now) take(e.now); fail(e); }
  busy = false; draw();
}
async function discard() {
  if (busy) return; busy = true; lock();
  try {
    for (const k of Object.keys(want.light)) if (!equal([].concat(want.light[k]), [].concat(have.light[k]))) await board.setLight(k, have.light[k]);
    for (const k of Object.keys(want.features)) if (want.features[k] !== have.features[k]) await board.setFeature(k, have.features[k]);
    take(have); say(readyText());
  } catch (e) { fail(e); }
  busy = false; draw();
}
// Lights and features act at once in the keyboard's RAM; only Save stores them. The newest value of each is sent, not every step of a slider.
const pending = new Map(); let sending = false;
async function live(kind, k, v) {
  want[kind][k] = v; pending.set(kind + k, [kind, k, v]); bar();
  if (sending) return; sending = true;
  try { while (pending.size) { const [id, [a, b, c]] = pending.entries().next().value; pending.delete(id); await (a === "light" ? board.setLight(b, c) : board.setFeature(b, c)); } }
  catch (e) { pending.clear(); fail(e); }
  sending = false;
}

// ---- drag and drop ----------------------------------------------------------
// Pointer based, so the picture under the pointer is ours. A source has _drag (what it carries), a target has _drop(what) and maybe _ok(what).
let drag = null, swallow = false;
const source = (n, what) => { n._drag = what; n.classList.add("grab"); return n; };
const target = (n, drop, ok) => { n._drop = drop; n._ok = ok; return n; };
function targetAt(e, what) {
  for (let n = document.elementFromPoint(e.clientX, e.clientY); n; n = n.parentElement) if (n._drop) return !n._ok || n._ok(what) ? n : null;
  return null;
}
addEventListener("pointerdown", (e) => { const n = e.target.closest?.(".grab"); swallow = false; if (n && e.button === 0) drag = { n, what: n._drag, x: e.clientX, y: e.clientY, over: null, ghost: null }; });
addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.ghost = h("div", { className: "ghost", textContent: drag.what.text }); document.body.append(drag.ghost); document.body.classList.add("dragging"); drag.n.classList.add("lifted");
  }
  e.preventDefault(); drag.ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
  const over = targetAt(e, drag.what);
  if (over !== drag.over) { drag.over?.classList.remove("drop"); (drag.over = over)?.classList.add("drop"); }
});
function endDrag(drop) {
  const d = drag; drag = null; if (!d?.ghost) return;
  d.ghost.remove(); document.body.classList.remove("dragging"); d.n.classList.remove("lifted"); d.over?.classList.remove("drop");
  swallow = true; setTimeout(() => { swallow = false; });           // the click that follows is part of the drag
  if (drop && d.over && want && !busy) d.over._drop(d.what);
}
addEventListener("pointerup", () => endDrag(true)); addEventListener("pointercancel", () => endDrag(false));
addEventListener("keydown", (e) => { if (e.key === "Escape" && drag?.ghost) { endDrag(false); swallow = true; } });
addEventListener("click", (e) => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);

const withMod = (code, bit) => { const s = split(code); return isPlain(s.base) && s.base < 0xe0 ? join({ base: s.base, mods: s.mods | bit, hold: "" }) : null; };
// what: { at } = a key of the picture, { code } = a function of the list, { mod } = a modifier to add
function dropOnKey(at, what) {
  const to = layer * PER_LAYER + at; chosen = at;
  if (what.at !== undefined) { const from = layer * PER_LAYER + what.at; [want.keys[from], want.keys[to]] = [want.keys[to], want.keys[from]]; }
  else want.keys[to] = what.mod ? withMod(want.keys[to], what.mod) : what.code;
  draw();
}

// ---- drawing ----------------------------------------------------------------
function lock() { for (const id of ["save", "discard", "connect", "connect2", "demo", "bt", "bt2", "pick"]) $(id).disabled = busy || finding || (id.startsWith("connect") && !navigator.hid && !program.seen); $("app").inert = $("nav").inert = $("kb").inert = busy; $("off").disabled = busy; }
function bar() { const on = dirty(); $("savebar").hidden = !on; $("save").disabled = busy || !!macroError; if (on) $("note").textContent = t(same(have, { ...want, light: have.light, features: have.features }) && !macroError ? "preview" : "unsaved"); }
function draw() {
  document.documentElement.lang = lang;
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
  document.title = want ? `${t(section)} – M87 Pro V2` : "M87 Pro V2";
  $("connect").textContent = t("connect"); $("connect").classList.add("main"); $("connect").hidden = !want || !demo; $("off").hidden = !want; $("off").textContent = t(demo ? "off_demo" : "disconnect");
  $("model").textContent = want ? "M87 Pro V2" : t("link_off"); $("link").textContent = !want ? "" : demo ? t("link_demo") : board?.device.bluetooth ? "Bluetooth" : isDongle(board.device) ? "Dongle 2.4G" : t("link_usb"); $("battery").textContent = want && installed && !demo ? "Firmware v" + installed : "";
  if (!!want !== shown) { shown = !!want; if (shown) { $("stage").classList.add("fresh"); setTimeout(() => $("stage").classList.remove("fresh"), 700); } }
  $("lang").replaceChildren(...Object.entries(TEXT).map(([k, v]) => h("button", { textContent: k.toUpperCase(), title: v.lang, "aria-pressed": k === lang, onclick() { lang = k; draw(); } })));
  const lit = !want || section === "light"; $("kb").classList.toggle("lit", lit); if (lit) shine();
  say(...message); lock(); bar(); if (!want) { $("nav").replaceChildren(); $("board").replaceChildren(); $("stage").classList.remove("stick"); return; }
  $("nav").replaceChildren(...SECTIONS.map((s) => h("button", { textContent: t(s), onclick: () => go(s), ...(s === section ? { "aria-current": "page" } : {}) })));
  const keys = section === "keys"; $("top").hidden = $("board").inert = !keys; $("stage").classList.toggle("stick", keys || section === "light");
  $("panel").className = section === "keys" ? "" : section === "macros" || section === "firmware" ? "one" : section === "light" ? "" : "even";
  drawBoard();
  $("panel").replaceChildren(...{ keys: keyPanel, macros: macroPanel, light: lightPanel, features: featurePanel, firmware: firmwarePanel }[section]());
}
const layerName = (l) => l < 2 ? t("layer" + l) : t("layer_n", l);
const index = () => layer * PER_LAYER + chosen;
function drawBoard() {
  $("top").replaceChildren(h("div", { className: "seg", role: "group" }, Array.from({ length: want.info.layers }, (_, l) => h("button", { textContent: layerName(l), "aria-pressed": l === layer, onclick: () => go("keys", l) }))),
    target(h("div", { className: "bin", textContent: t("bin") }), (w) => { chosen = w.at; set(factory(layer, w.at)); }, (w) => w.at !== undefined),
    h("button", { textContent: t("resetLayer"), onclick() { for (const k of KEYS) want.keys[layer * PER_LAYER + k.at] = factory(layer, k.at); draw(); } }));
  const SHORT = { "Print Screen": "PrtSc", "Scroll Lock": "ScrLk", "Page Up": "PgUp", "Page Down": "PgDn", Insert: "Ins", Delete: "Del", "Caps Lock": "Caps", Pause: "Pause" };   // what fits on a cap
  const shownLayer = section === "keys" ? layer : 0;
  $("board").replaceChildren(...KEYS.map((k) => {
    const i = shownLayer * PER_LAYER + k.at, c = want.keys[i], name = label(c, t);
    const under = c === 1 ? label(want.keys[k.at], t) : "";
    const shown = SHORT[under || name] ?? (under || name);
    const b = h("button", { title: under ? `${name} ${under}` : name, "aria-pressed": k.at === chosen, onclick() { chosen = k.at; draw(); $("board").querySelector("[aria-pressed=true]")?.focus(); },
      className: "key r" + k.y + (c === 1 ? " pass" : c !== factory(shownLayer, k.at) ? " custom" : "") + (c !== have.keys[i] ? " changed" : "") },
      h("b", { textContent: shown, className: shown.length > (k.w < 1.5 ? 5 : k.w < 2 ? 6 : 9) ? "long" : "" }));
    put(b, k);
    return target(source(b, { at: k.at, text: under || name }), (w) => dropOnKey(k.at, w), (w) => w.at !== k.at && (!w.mod || withMod(c, w.mod) !== null));
  }));
}
const card = (...kids) => h("section", { className: "card" }, kids);
const set = (c) => { want.keys[index()] = c; draw(); };
function keyPanel() {
  const c = want.keys[index()], s = split(c), f = factory(layer, chosen), plain = isPlain(s.base);
  const right = !!(s.mods & 16), mods = s.mods & 15;
  const left = card(h("div", { className: "now" }, h("span", { className: "help", textContent: t("now") }), h("b", { textContent: c === 1 ? t("same") : label(c, t) }), c !== f && h("span", { className: "help", textContent: t("factoryWas", f === 1 ? t("same") : label(f, t)) })),
    c === 0x7c00 && h("p", { className: "help warn", textContent: t("bootWarn") }),
    c === 0x7013 && h("p", { className: "help", textContent: t("nkroHelp") }),
    !KEYS.some((k) => { const v = want.keys[k.at]; return v === 0x5221 || v === 0x5261 || v === 0x5201 || split(v).hold === "l1"; }) && h("p", { className: "help warn", textContent: t("noFn") }),
    h("div", { className: "row" }, c !== f && h("button", { textContent: t("toFactory"), onclick: () => set(f) }), layer > 0 && c !== 1 && h("button", { textContent: t("same"), onclick: () => set(1) }), c !== 0 && h("button", { textContent: t("disable"), onclick: () => set(0) })),
    plain && s.base < 0xe0 && [h("h3", { textContent: t("withMods") }), h("div", { className: "row" }, MODS.map(([bit, n]) => source(h("button", { className: "chip", textContent: n, "aria-pressed": !!(mods & bit), onclick: () => { const m = mods ^ bit; set(join({ base: s.base, mods: m && m | (right ? 16 : 0), hold: "" })); } }), { mod: bit, text: "+" + n }))),
      mods > 0 && h("label", { className: "sw" }, h("input", { type: "checkbox", checked: right, onchange: () => set(join({ base: s.base, mods: s.mods ^ 16, hold: "" })) }), h("span", { textContent: t("right") }))],
    plain && h("div", { className: "f" }, h("h3", { textContent: t("hold") }), choose([["", t("holdNone")], ...MODS.map(([b, n]) => ["m" + b, n]), ...Array.from({ length: want.info.layers - 1 }, (_, l) => ["l" + (l + 1), layerName(l + 1)])], s.hold, (v) => set(join({ base: s.base, mods: 0, hold: v }))), h("span", { className: "help", textContent: t("holdHelp") })));
  const codes = group === "layers" ? layerCodes(want.info.layers) : group === "macros" ? Array.from({ length: want.info.macros }, (_, i) => 0x7700 + i) : GROUPS[group];
  return [left, card(h("p", { className: "help", textContent: t("dragHelp") }), h("div", { className: "tabs" }, [...Object.keys(GROUPS), "layers", "macros"].map((g) => h("button", { textContent: t("g_" + g), "aria-pressed": g === group, onclick() { group = g; draw(); } }))),
    h("div", { className: "pal" + (["chars", "numpad"].includes(group) ? "" : " wide") }, codes.map((x) => source(h("button", { textContent: label(x, t), "aria-pressed": x === c, onclick: () => set(x) }), { code: x, text: label(x, t) }))))];
}
function choose(options, value, change) {
  if (!options.some(([v]) => v === value)) options = [...options, [value, String(value)]];
  return h("div", { className: "row" }, options.map(([v, n]) => h("button", { className: "chip", textContent: n, "aria-pressed": v === value, onclick: () => { change(v); draw(); } })));
}
function macroPanel() {
  const used = h("p", { className: "help" });
  const check = () => {
    const r = macrosIn(texts, want.info.macroSize); macroError = r.buffer ? null : r;
    if (r.buffer) want.macros = equal(r.buffer, have.macros) || texts.every((x, i) => x === macrosOut(have.macros, want.info.macros)[i]) ? have.macros.slice() : r.buffer;
    used.textContent = r.full ? t("macroFull", r.used) : r.error ? t("macroBad", r.error) + ` (Macro ${r.at + 1})` : t("macroUsed", `${r.used} / ${want.info.macroSize}`);
    used.classList.toggle("warn", !!macroError); areas.forEach((a, i) => a.setAttribute("aria-invalid", r.at === i && !!r.error)); bar();
  };
  const areas = texts.map((x, i) => h("textarea", { value: x, rows: 1, spellcheck: false, "aria-label": "Macro " + (i + 1), oninput(e) { texts[i] = e.target.value; check(); } }));
  check();
  return [card(h("p", { className: "help", textContent: t("macroHelp") }), h("p", { className: "help", textContent: t("macroUse") }), used, h("div", { className: "macros" }, areas.map((a, i) => h("label", { className: "macro" }, h("span", { textContent: "Macro " + (i + 1) }), a))))];
}
function slider(name, value, min, max, change) {
  const num = h("input", { type: "number", min, max, value, "aria-label": name }), range = h("input", { type: "range", min, max, value, "aria-label": name });
  const go = (v) => { v = Math.min(max, Math.max(min, Math.round(+v || 0))); range.value = v; change(v); return v; };
  range.oninput = () => { num.value = go(range.value); }; num.onchange = () => { num.value = go(num.value); };
  return h("div", { className: "sl" }, h("span", { textContent: name }), num, range);
}
const rgb = ([hue, sat]) => { const f = (n) => { const k = (n + hue / 255 * 6) % 6; return Math.round(255 * (1 - sat / 255 * Math.max(0, Math.min(k, 4 - k, 1)))); }; return "#" + [5, 3, 1].map((n) => f(n).toString(16).padStart(2, "0")).join(""); };
const hsv = (s) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), v = Math.max(r, g, b), d = v - Math.min(r, g, b); if (!d) return [0, 0]; const x = v === r ? (g - b) / d + 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4; return [Math.round(x % 6 / 6 * 255), Math.round(d / v * 255)]; };
const SWATCHES = [[0, 255], [14, 255], [28, 255], [43, 255], [85, 255], [120, 255], [142, 255], [170, 255], [191, 255], [213, 255], [234, 200], [0, 0]];
let pictures = [];                                                      // [canvas, effect or null for the chosen one]
function picture(effect, width) { const c = h("canvas", { width, height: Math.round(width * HEIGHT) }); c.setAttribute("aria-hidden", "true"); pictures.push([c, effect]); return c; }
const still = matchMedia("(prefers-reduced-motion: reduce)"); let painted = 0;
const HERO = { effect: 6, color: [0, 255], speed: 110, brightness: 255 }; let shining = 0, shone = 0, shown = false;
/** The light on the photo: the chosen effect on the light page, a rainbow while nothing is connected. */
function shine(now) {
  if (now === undefined) { if (!shining) shining = requestAnimationFrame(shine); return; }
  shining = 0; if (document.hidden || want && section !== "light") return;
  if (now - shone > 45) { shone = now; const l = want?.light ?? HERO; paint($("glow"), l, still.matches ? 5000 : now, l.effect, want ? .15 + .85 * l.brightness / 255 : 1, place, W); }
  shining = requestAnimationFrame(shine);
}
document.addEventListener("visibilitychange", () => shine());
function animate(now) {
  if (section !== "light" || !want || !pictures[0]?.[0].isConnected) { pictures = []; return; }
  if (now - painted > 60) {                                             // about 15 pictures a second
    painted = now; const t = still.matches ? 5000 : now;
    for (const [c, e] of pictures) paint(c, want.light, t, e ?? want.light.effect, e === null ? .15 + .85 * want.light.brightness / 255 : 1);
  }
  requestAnimationFrame(animate);
}
function lightPanel() {
  const l = want.light, on = l.effect > 0, own = OWN_COLORS.includes(l.effect), pick = (c) => { live("light", "color", c); draw(); };
  pictures = []; requestAnimationFrame(animate);
  const hue = h("input", { type: "range", min: 0, max: 255, value: l.color[0], className: "hue", "aria-label": t("hue") }), sat = h("input", { type: "range", min: 0, max: 255, value: l.color[1], className: "sat", "aria-label": t("sat") });
  const other = h("input", { type: "color", value: rgb(l.color), "aria-label": t("custom"), oninput() { const c = hsv(other.value); [hue.value, sat.value] = c; slide(); }, onchange: () => draw() });
  const slide = () => { const c = [+hue.value, +sat.value]; sat.style.setProperty("--full", rgb([c[0], 255])); other.value = rgb(c); live("light", "color", c); };
  hue.oninput = () => { if (+sat.value === 0) sat.value = 255; slide(); }; sat.oninput = slide; hue.onchange = sat.onchange = () => draw(); sat.style.setProperty("--full", rgb([l.color[0], 255]));
  const tile = (e) => h("button", { className: "fx", "aria-pressed": e === l.effect, onclick() { live("light", "effect", e); draw(); } }, picture(e, 148), h("span", { textContent: TEXT[lang].fx[e] }));
  return [h("div", { className: "stack" },
    on && card(h("h2", { textContent: t("color") }), own ? h("p", { className: "help", textContent: t("ownColors") }) : [
      h("div", { className: "row" }, SWATCHES.map((c) => { const b = h("button", { className: "swatch", title: rgb(c), "aria-label": rgb(c), "aria-pressed": equal(c, l.color), onclick: () => pick(c) }); b.style.background = rgb(c); return b; })),
      h("label", { className: "f" }, h("span", { textContent: t("hue") }), hue), h("label", { className: "f" }, h("span", { textContent: t("sat") }), sat), h("label", { className: "row" }, other, h("span", { textContent: t("custom") }))],
      slider(t("brightness"), l.brightness, 0, 255, (v) => live("light", "brightness", v)), l.effect !== 1 && slider(t("speed"), l.speed, 0, 255, (v) => live("light", "speed", v))),
    card(h("h2", { textContent: t("zones") }), ["keylight", "sidelight", "lightbar"].map(toggle))),
  card(Object.entries(FX).map(([g, list]) => [h("h3", { textContent: t("fx_" + g) }), h("div", { className: "fxs" }, list.map(tile))]), h("p", { className: "help", textContent: t("previewNote") }))];
}
const toggle = (k) => h("label", { className: "sw" }, h("input", { type: "checkbox", checked: !!want.features[k], onchange(e) { live("features", k, +e.target.checked); draw(); } }), h("span", { textContent: t("f_" + k) }));
function featurePanel() {
  const f = want.features;
  return [card(h("h2", { textContent: t("typing") }), toggle("autoshift"), !!f.autoshift && slider(t("f_autoshiftMs"), f.autoshiftMs, 80, 255, (v) => live("features", "autoshiftMs", v)),
    toggle("socd"), !!f.socd && [h("div", { className: "f" }, h("span", { textContent: t("f_socdMode") }), choose([[0, t("socd0")], [1, t("socd1")]], f.socdMode, (v) => live("features", "socdMode", v))), ["socdAD", "socdWS", "socdLR", "socdUD"].map(toggle)], h("p", { className: "help", textContent: t("socdNote") })),
  card(h("h2", { textContent: t("power") }), toggle("eco"), !!f.eco && slider(t("f_ecoMinutes"), f.ecoMinutes, 1, 10, (v) => live("features", "ecoMinutes", v)), h("p", { className: "help", textContent: t("batteryNote") }))];
}

function firmwarePanel() {
  const latest = installed === FIRMWARE.version;
  return [card(h("h2", { textContent: "Firmware" }),
    h("p", {}, t("fw_now") + " ", h("b", { textContent: installed ? "v" + installed : t(installed === null ? "fw_old" : "fw_unknown") })), h("p", {}, t("fw_latest") + " ", h("b", { textContent: "v" + FIRMWARE.version })),
    installed !== undefined && h("p", { textContent: t(latest ? "fw_uptodate" : "fw_update") }), h("p", {}, h("a", { href: "flash.html", className: "btn", textContent: t(latest ? "up_open" : "up_go") })), h("p", { className: "help", textContent: t("fw_cable") }))];
}

// ---- start ------------------------------------------------------------------
$("connect").onclick = () => find(true); $("off").onclick = () => demo ? location.hash = "#/" + section : disconnect(); $("connect2").onclick = () => find(true); $("pick").onclick = () => pick(); $("bt").onclick = setup; $("bt2").onclick = () => { launch(); say("bt_open"); setup(); }; $("demo").onclick = () => { location.hash = "#/demo/" + section; }; $("save").onclick = save; $("discard").onclick = discard;
addEventListener("beforeunload", (e) => { if (dirty() && !demo) e.preventDefault(); });
// Fn keys on the keyboard change the lights too, so read again when the page comes back.
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !board || board.device.bluetooth || busy || sending || dirty()) return; busy = true;
  try { const s = await board.readAll(); if (!dirty()) take(s); } catch (e) { fail(e); } busy = false; draw();
});
if (navigator.hid) {
  navigator.hid.addEventListener("disconnect", (e) => { if (board?.device !== e.device) return; board = null; gone(); draw(); say("lost", true); });
  navigator.hid.addEventListener("connect", (e) => { if (!board && !finding && !off && isBoard(e.device) && !address().pretend) start(e.device, false); });
} else say("nohid", true);
setInterval(() => { if (board?.device.bluetooth) running(3000); }, 240000);   // the program ends when no page has used it for 15 minutes
route(); if (!address().pretend) find(false);
