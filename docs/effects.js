// Draws the keyboard's light effects, after the formulas in the firmware (QMK's animations and rgb_matrix_kb.inc).
// All values are 0-255 like there; x runs 0-236 and y 0-76 over the keyboard. The "as you type" ones get made-up key presses.
import { KEYS } from "./keys.js";
export const GROUPS = { steady: [0, 1, 2], moving: [3, 4, 5, 6, 7, 8, 9, 10, 11, 18, 19, 20, 21, 22, 23, 24], typing: [12, 13, 14, 15, 16, 17, 25] };
export const OWN_COLORS = [5, 6, 7, 8, 9, 10, 12];                    // these ignore the chosen color
const LEDS = KEYS.map((k, i) => ({ i, x: (k.x + k.w / 2) * 236 / 18.5, y: 6 + k.y * 14, k }));
const byte = (v) => ((v % 256) + 256) % 256, clip = (v) => Math.max(0, Math.min(255, v)), sin8 = (v) => 128 + 127 * Math.sin(v * Math.PI / 128), CX = 118, CY = 38;
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };
const noise = (i) => (Math.round(sin8(i * 167)) ^ (i * 53)) & 255;

// One press every 450 ms at a place that depends only on the time, so every picture shows the same typing.
function presses(t) { const n = Math.floor(t / 450), out = []; for (let j = 0; j < 5; j++) out.push({ led: LEDS[Math.floor(hash(n - j) * LEDS.length)], age: t - (n - j) * 450 }); return out; }

function color(e, { i, x, y }, t, h, s, speed, hits) {
  const time = t * (speed / 4 + 1) / 256, slow = t * (speed / 8 + 2) / 256, dx = x - CX, dy = y - CY, dist = Math.hypot(dx, dy), pace = (speed + 1) / 256;
  const own = hits.filter((p) => p.led.i === i)[0];
  switch (e) {
    case 1: return [h, s, 255];
    case 2: return [h + speed / 4 * x / 32, s, 255];
    case 3: return [h, s, Math.abs(sin8(t * (speed / 8) / 256) - 128) * 2];
    case 4: return [h, s, byte(dist - time - Math.atan2(dy, dx) * 128 / Math.PI)];
    case 5: return [y - time, s, 255];
    case 6: return [h + Math.abs(dy) + x - time, s, 255];
    case 7: return [dist - time - Math.atan2(dy, dx) * 128 / Math.PI, s, 255];
    case 8: { const a = time * Math.PI / 128; return [h + (dy * 3 * Math.cos(a) + (56 - Math.abs(dx)) * 3 * Math.sin(a)), s, 255]; }
    case 9: { const f = t * (speed / 10 + 1) / 256; return y > CY ? [170 - (x * 3 - y * 3 + f), s, 255] : [x * 3 - y * 3 - f, s, 255]; }
    case 10: { const n = Math.floor(t / 1500 + hash(i)); return [hash(i + n * 91) * 255, 127 + hash(i * 3 + n) * 128, 255]; }
    case 11: return [h + Math.abs(byte(x - time + 128) - 128) * 24 / 255, s, 255];
    case 12: { let heat = 0; for (const p of hits) heat += Math.max(0, 1 - Math.hypot(p.led.x - x, p.led.y - y) / 42) * 230 * Math.max(0, 1 - p.age / 2200); heat = clip(heat); return [170 - heat * .67, 255, clip(heat * 3)]; }
    case 13: return [h, s, own ? clip(255 - own.age * pace) : 0];
    case 14: return [h + (own ? clip(255 - own.age * pace) / 4 : 0), s, 255];
    case 15: return [h, s, clip(hits.reduce((v, p) => v + clip(255 - p.age * pace - Math.hypot(p.led.x - x, p.led.y - y) * 5), 0))];
    case 16: return [h + dy / 4, s, clip(hits.reduce((v, p) => { const ax = Math.abs(p.led.x - x), ay = Math.abs(p.led.y - y), d = ax + ay; return v + (d > 72 || (ax > 8 && ay > 8) ? 0 : clip(255 - Math.abs(p.age * pace - d))); }, 0))];
    case 17: return [h, s, clip(hits.reduce((v, p) => { const w = p.age * pace - Math.hypot(p.led.x - x, p.led.y - y); return v + (w < 0 ? 0 : clip(255 - w)); }, 0))];
    case 18: return [h, s, Math.abs(sin8((t + i * 315) * (speed / 8) / 256) - 128) * 2];
    case 19: { const p = noise(i); let k = sin8(slow + p) * sin8(slow * 2 + sin8(i * 89 + 37)) / 255; k = k * k / 255; return [h + p / 8 - 16, clip(s - Math.max(0, k - 170) * 3), clip(k + 51)]; }
    case 20: { const p = noise(i); return [h + p / 8 - 16, s, Math.abs(sin8((time + p) / 2) - 128) * 2]; }
    case 21: { const a = sin8(x + sin8(y * 2 + slow) / 2 - slow), c = a * sin8(x * 2 - y + slow * 1.5) / 255; return [h + a / 4 - 32, clip(s - c / 4), clip(90 + c * .65 + c / 4)]; }
    case 22: { const k = (sin8(x * 2 + slow) + sin8(y * 3 - slow * 1.1) + sin8(Math.hypot(dx, dy * 2) * 2 - slow)) / 3; return [h + k / 2, s, 110 + k * .57]; }
    case 23: { const f = (sin8(x / 2 + y * 2 + slow * 2) + sin8(x + y + slow * 3 + 64)) / 2, k = clip(125 + f * .51 - Math.max(0, 70 - y) * 1.5); return [h + k * .1, clip(s - Math.max(0, k - 220) * 3), 85 + k * .67]; }
    case 24: { const lane = Math.floor(y / 8), pos = (((t * (speed / 8 + 8) * (lane & 1 ? 1.25 : 1) / 256 - x + lane * 173) % 512) + 512) % 512, tw = (sin8(i * 97 + slow) / 255) ** 4;
      const m = pos < 24 ? pos / 24 : pos < 184 ? (1 - (pos - 24) / 160) ** 2 : 0, core = pos < 24 ? m : pos < 52 ? (52 - pos) / 28 : 0; return [h + (pos > 24 && pos < 184 ? (pos - 24) / 4 : 0), clip(s - core * 210), clip(18 + tw * 58 + 220 * m)]; }
    case 25: return [h + (own ? hash(Math.floor((t - own.age) / 450)) * 255 : 0), s, own ? clip(255 - own.age * pace) : 0];
    default: return [0, 0, 0];
  }
}
export function paint(canvas, light, t, effect = light.effect, dim = 1, place = null, width = 0) {   // place: draw on the photo, at these rectangles
  const g = canvas.getContext("2d"), u = canvas.width / 18.5, floor = place ? 0 : 38, hits = presses(t), gap = Math.max(1, u * .08);
  g.clearRect(0, 0, canvas.width, canvas.height);
  for (const led of LEDS) {
    const [h, s, v] = color(effect, led, t, light.color[0], light.color[1], light.speed, hits), a = s / 255, b = v / 255 * dim, hue = byte(h) / 255 * 6;
    const f = (n) => { const k = (n + hue) % 6; return floor + (255 - floor) * b * (1 - a * Math.max(0, Math.min(k, 4 - k, 1))); };
    g.fillStyle = `rgb(${f(5)},${f(3)},${f(1)})`;
    if (place) { g.fillRect(...place(led.k).map((v) => v * canvas.width / width)); continue; }
    g.beginPath(); g.roundRect(led.k.x * u + gap / 2, (led.k.y + (led.k.y ? .25 : 0)) * u + gap / 2, led.k.w * u - gap, u - gap, u * .16); g.fill();
  }
}
export const HEIGHT = 6.25 / 18.5;
