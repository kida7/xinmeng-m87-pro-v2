// Keyboard layout, key codes (QMK) and macros. No DOM here.
import { COLS, PER_LAYER } from "./protocol.js";
const row = (r, y, list) => { let x = 0; const out = []; for (const e of list) { if (Array.isArray(e)) { x += e[0]; continue; } const [c, w = 1] = typeof e === "number" ? [e] : e.k; out.push({ at: r * COLS + c, x, y, w }); x += w; } return out; };
const k = (c, w) => ({ k: [c, w] }), gap = (n) => [n];
export const KEYS = [
  ...row(0, 0, [0, gap(1), 1, 2, 3, 4, gap(.5), 5, 6, 7, 8, gap(.5), 9, 10, 11, 12, gap(.5), 14, 15, 16]),
  ...row(1, 1, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, k(13, 2), gap(.5), 14, 15, 16]),
  ...row(2, 2, [k(0, 1.5), 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, k(13, 1.5), gap(.5), 14, 15, 16]),
  ...row(3, 3, [k(0, 1.75), 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, k(13, 2.25)]),
  ...row(4, 4, [k(0, 2.25), 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, k(13, 2.75), gap(1.5), 15]),
  ...row(5, 5, [k(0, 1.25), k(1, 1.25), k(2, 1.25), k(6, 6.25), k(10, 1.25), k(11, 1.25), k(12, 1.25), k(13, 1.25), gap(.5), 14, 15, 16]),
];

const N = { 0x28: "Enter", 0x29: "Esc", 0x2a: "Backspace", 0x2b: "Tab", 0x2c: "Space", 0x2d: "-", 0x2e: "=", 0x2f: "[", 0x30: "]", 0x31: "\\", 0x33: ";", 0x34: "'", 0x35: "`", 0x36: ",", 0x37: ".", 0x38: "/",
  0x39: "Caps Lock", 0x46: "Print Screen", 0x47: "Scroll Lock", 0x48: "Pause", 0x49: "Insert", 0x4a: "Home", 0x4b: "Page Up", 0x4c: "Delete", 0x4d: "End", 0x4e: "Page Down", 0x4f: "→", 0x50: "←", 0x51: "↓", 0x52: "↑",
  0x53: "Num Lock", 0x54: "Num /", 0x55: "Num *", 0x56: "Num -", 0x57: "Num +", 0x58: "Num Enter", 0x63: "Num .", 0x65: "Menu",
  0xe0: "Ctrl", 0xe1: "Shift", 0xe2: "Alt", 0xe3: "Win", 0xe4: "RCtrl", 0xe5: "RShift", 0xe6: "RAlt", 0xe7: "RWin" };
for (let i = 0; i < 26; i++) N[4 + i] = String.fromCharCode(65 + i);
for (let i = 0; i < 10; i++) { N[0x1e + i] = "1234567890"[i]; N[0x59 + i] = "Num " + "1234567890"[i]; }
for (let i = 0; i < 12; i++) { N[0x3a + i] = "F" + (i + 1); N[0x68 + i] = "F" + (i + 13); }
export const NAMES = N;
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const GROUPS = {
  chars: [...span(0x04, 0x27), 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38],
  control: [0x29, 0x2b, 0x39, 0x28, 0x2a, 0x2c, 0x65, ...span(0xe0, 0xe7), 0x49, 0x4c, 0x4a, 0x4d, 0x4b, 0x4e, 0x50, 0x51, 0x52, 0x4f, 0x46, 0x47, 0x48, ...span(0x3a, 0x45), ...span(0x68, 0x73)],
  numpad: [...span(0x53, 0x63)],
  media: [0xa9, 0xaa, 0xa8, 0xae, 0xac, 0xab, 0xad, 0xaf, 0xbd, 0xbe, 0xb2, 0xb3, 0xb5, 0xb1, 0xb4, 0xb6, 0xb7, 0xb9, 0xa5, 0xa6],
  device: [0x7e00, 0x7e01, 0x7e02, 0x7e05, 0x7843, 0x7844, 0x7845, 0x7846, 0x7849, 0x784a, 0x784b, 0x784c, 0x7842, 0x7e06, 0x7e03, 0x7e04, 0x7e07, 0x7e08, 0x7c15, 0x700b, 0x7013, 0x7c00],
};
export const layerCodes = (n) => span(1, n - 1).flatMap((l) => [0x5220 | l, 0x5260 | l]).concat(0x5200);
export const MODS = [[1, "Ctrl"], [2, "Shift"], [4, "Alt"], [8, "Win"]];

/** A key code as the page edits it: plain key, key with modifiers, or key with a second job while held. */
export function split(c) {
  if (c > 0xff && c < 0x2000) return { base: c & 255, mods: c >> 8, hold: "" };
  if (c >= 0x2000 && c < 0x4000) return { base: c & 255, mods: 0, hold: "m" + (c >> 8 & 31) };
  if (c >= 0x4000 && c < 0x5000) return { base: c & 255, mods: 0, hold: "l" + (c >> 8 & 15) };
  return { base: c, mods: 0, hold: "" };
}
export const join = ({ base, mods, hold }) => base > 0xff ? base : hold ? (hold[0] === "m" ? 0x2000 : 0x4000) | +hold.slice(1) << 8 | base : mods << 8 | base;
export const isPlain = (c) => c > 3 && (c <= 0xa4 || c >= 0xe0 && c <= 0xe7);
const modText = (m) => { const r = m & 16 ? "R" : ""; return MODS.filter(([b]) => m & b).map(([, n]) => r + n).join("+"); };
export function label(c, t) {
  const has = (key) => { const s = t(key); return s === key ? null : s; };
  if (c === 0) return t("k_none"); if (c === 1) return "▽";
  if (NAMES[c]) return NAMES[c];
  const s = split(c);
  if (s.mods) return modText(s.mods) + (s.base ? "+" + label(s.base, t) : "");
  if (s.hold) return label(s.base, t) + " / " + (s.hold[0] === "m" ? modText(+s.hold.slice(1)) : t("layer_n", s.hold.slice(1)));
  if (c >= 0x5220 && c < 0x5240) return c === 0x5221 ? "Fn" : t("hold_layer", c & 31);
  if (c >= 0x5260 && c < 0x5280) return t("toggle_layer", c & 31);
  if (c >= 0x5200 && c < 0x5220) return t("go_layer", c & 31);
  if (c >= 0x7700 && c < 0x7780) return "Macro " + ((c & 127) + 1);
  return has("k_" + c.toString(16)) || "0x" + c.toString(16).padStart(4, "0");
}

// What the firmware loads after a reset (keymaps/default/keymap.c). Layers 2 and 3 start transparent.
const hex = (s) => s.trim().split(/\s+/).map((v) => parseInt(v, 16));
const L0 = hex(`29 3a 3b 3c 3d 3e 3f 40 41 42 43 44 45 0 46 47 48  35 1e 1f 20 21 22 23 24 25 26 27 2d 2e 2a 49 4a 4b
 2b 14 1a 8 15 17 1c 18 c 12 13 2f 30 31 4c 4d 4e  39 4 16 7 9 a b d e f 33 34 0 28 0 0 0
 e1 0 1d 1b 6 19 5 11 10 36 37 38 0 e5 0 52 0  e0 e3 e2 0 0 0 2c 0 0 0 e6 5221 65 e4 50 51 4f`);
const L1 = hex(`7c00 b3 b5 b2 af ac ab ae ad a8 aa a9 1 0 1 1 1  1 7e00 7e01 7e02 1 1 1 1 1 1 1 1 1 7e06 1 1 1
 1 1 1 1 1 1 1 1 1 1 1 1 1 7843 7845 7e04 1  1 1 1 1 1 1 1 1 1 1 1 1 0 1 0 0 0
 7c15 0 1 1 1 1 1 1 1 1 1 7e07 0 1 0 7849 0  1 700b 7e05 0 0 0 1 0 0 0 7e05 1 1 7e03 784c 784a 784b`);
export const factory = (layer, at) => layer === 0 ? L0[at] : layer === 1 ? L1[at] : 1;
export const factoryKeys = (layers) => Uint16Array.from({ length: layers * PER_LAYER }, (_, i) => factory(Math.floor(i / PER_LAYER), i % PER_LAYER));

// ---- macros: text on the page, bytes in the keyboard ------------------------
// Bytes: a plain character, or 1 then 1/2/3 (tap, press, release) and a key, or 1 4 "ms" "|". Zero ends a macro.
const CODE = new Map(Object.entries(N).map(([c, n]) => [n.toLowerCase(), +c]));
const token = (c) => N[c] || "0x" + c.toString(16);
const codeOf = (s) => { const n = s.trim().toLowerCase(); if (/^0x[0-9a-f]{1,2}$/.test(n)) return +n || null; return CODE.get(n) ?? null; };
export function macroBytes(text) {
  const out = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== "{") {
      const c = ch.charCodeAt(0);
      if (c !== 10 && c !== 9 && (c < 32 || c > 126)) return { error: ch };
      out.push(c); continue;
    }
    if (text[i + 1] === "{") { out.push(123); i++; continue; }
    const end = text.indexOf("}", i + 2);
    if (end < 0) return { error: text.slice(i, i + 12) };
    const word = text.slice(i + 1, end), wait = /^\s*(?:wait\s+)?(\d{2,5})\s*(?:ms)?\s*$/i.exec(word); i = end;
    if (wait) { out.push(1, 4, ...[...String(+wait[1])].map((d) => d.charCodeAt(0)), 124); continue; }
    if (/^[+-][^+-]/.test(word)) { const c = codeOf(word.slice(1)); if (!c) return { error: `{${word}}` }; out.push(1, word[0] === "+" ? 2 : 3, c); continue; }
    const codes = word.split(/\+(?=.)/).map(codeOf);
    if (!codes.length || codes.some((c) => !c)) return { error: `{${word}}` };
    const key = codes.pop();
    for (const c of codes) out.push(1, 2, c);
    out.push(1, 1, key);
    for (const c of codes.reverse()) out.push(1, 3, c);
  }
  return { bytes: out };
}
export function macroText(b) {
  const steps = [];
  for (let i = 0; i < b.length; i++) {
    if (b[i] !== 1) { steps.push([0, b[i] === 123 ? "{{" : String.fromCharCode(b[i])]); continue; }
    const kind = b[++i];
    if (kind === 4) { let s = ""; while (++i < b.length && b[i] !== 124) s += String.fromCharCode(b[i]); steps.push([0, `{wait ${s}}`]); }
    else steps.push([kind, b[++i]]);
  }
  let out = "";
  for (let i = 0; i < steps.length; i++) {
    let n = 0; while (steps[i + n]?.[0] === 2) n++;
    const downs = steps.slice(i, i + n).map((s) => s[1]);
    if (n && steps[i + n]?.[0] === 1 && downs.every((c, j) => { const u = steps[i + 2 * n - j]; return u?.[0] === 3 && u[1] === c; })) {
      out += `{${[...downs, steps[i + n][1]].map(token).join("+")}}`; i += 2 * n; continue;
    }
    const [kind, v] = steps[i];
    out += kind === 0 ? v : kind === 1 ? `{${token(v)}}` : `{${kind === 2 ? "+" : "-"}${token(v)}}`;
  }
  return out;
}
export function macrosOut(buffer, count) {
  const list = []; let from = 0;
  while (list.length < count) { let end = buffer.indexOf(0, from); if (end < 0) end = buffer.length; list.push(macroText([...buffer.slice(from, end)])); from = Math.min(end + 1, buffer.length); }
  return list;
}
/** All macros share one buffer. Returns its bytes, or what is wrong and in which macro. */
export function macrosIn(texts, size) {
  const out = [];
  for (let i = 0; i < texts.length; i++) { const r = macroBytes(texts[i]); if (r.error) return { error: r.error, at: i }; out.push(...r.bytes, 0); }
  if (out.length > size) return { full: true, used: out.length };
  const buffer = new Uint8Array(size); buffer.set(out); return { buffer, used: out.length };
}
