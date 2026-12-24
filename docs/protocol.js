// VIA protocol for the M87 Pro V2 running QMK. No DOM here, so Node can test it.
export const FILTER = { vendorId: 0x0c45, productId: 0x8006, usagePage: 0xff60, usage: 0x61 };   // USB cable
export const DONGLE = { ...FILTER, vendorId: 0x05ac, productId: 0x024f };                          // 2.4G receiver
export const ROWS = 6, COLS = 17, PER_LAYER = ROWS * COLS;
const CHUNK = 28;
export class KbError extends Error { constructor(code) { super(code); this.code = code; } }
const is = (d, f) => d.vendorId === f.vendorId && d.productId === f.productId;
export const isDongle = (d) => is(d, DONGLE);
// The receiver has two interfaces with this usage: 32 bytes leads to the keyboard, 64 bytes is answered by the receiver itself.
const bytes = (c) => (c.outputReports ?? []).flatMap((r) => r.items ?? []).reduce((n, i) => n + i.reportSize * i.reportCount, 0) / 8;
export const isBoard = (d) => (is(d, FILTER) || is(d, DONGLE)) &&
  d.collections.some((c) => c.usagePage === FILTER.usagePage && c.usage === FILTER.usage && [0, 32].includes(bytes(c)));
export const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

// Settings: [channel, id]. Channel 3 is QMK's RGB matrix, 0 is this keyboard's own.
export const LIGHT = { brightness: 1, effect: 2, speed: 3, color: 4 };
export const FEATURES = { keylight: 1, sidelight: 2, lightbar: 3, eco: 4, autoshift: 5, autoshiftMs: 6, ecoMinutes: 7,
  socd: 8, socdMode: 9, socdAD: 10, socdWS: 11, socdLR: 12, socdUD: 13 };

export class Board {
  constructor(device, { timeout = device.bluetooth ? 20000 : isDongle(device) ? 150 : 500, tries = device.bluetooth ? 1 : isDongle(device) ? 12 : 4 } = {}) {   // the Bluetooth helper repeats by itself
    Object.assign(this, { device, timeout, tries, waiting: null, queue: Promise.resolve() });
    this.onReport = (e) => {
      const d = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength), w = this.waiting;
      // The firmware echoes the request. 0xFF in place of the command means "not supported".
      if (!w || (d[0] !== w.head[0] && d[0] !== 0xff) || w.head.some((v, i) => i && v !== d[i])) return;
      this.waiting = null; d[0] === 0xff ? w.fail(new KbError("err_unsupported")) : w.done(d.slice());
    };
  }
  async open() { if (!this.device.opened) await this.device.open(); this.device.addEventListener("inputreport", this.onReport); }
  async close() { this.device.removeEventListener("inputreport", this.onReport); if (this.device.opened) await this.device.close(); }
  // match: how many leading bytes of the reply must equal the request.
  ask(bytes, match = 1) {
    const job = async () => {
      let error;
      for (let n = 0; n < this.tries; n++) {
        if (!this.device.opened) throw new KbError("err_lost");
        const out = new Uint8Array(32); out.set(bytes);
        let timer;
        const reply = new Promise((done, fail) => {
          this.waiting = { head: bytes.slice(0, match), done, fail };
          timer = setTimeout(() => fail(new KbError(this.device.bluetooth ? "bt_timeout" : "err_silent")), this.timeout);
        });
        reply.catch(() => {});
        try { const sent = this.device.sendReport(0, out); await Promise.race([sent, reply]); return await reply; }   // a send that never ends (Chrome is waiting for a permission) must not hang the page
        catch (e) { error = e; if (e.code === "err_unsupported") throw e; }
        finally { clearTimeout(timer); this.waiting = null; }
      }
      throw error instanceof KbError ? error : new KbError("err_lost");
    };
    const p = this.queue.then(job, job); this.queue = p.catch(() => {}); return p;
  }
  async #block(cmd, size) {
    const out = new Uint8Array(size);
    for (let a = 0; a < size; a += CHUNK) {
      const n = Math.min(CHUNK, size - a);
      out.set((await this.ask([cmd, a >> 8, a & 255, n], 4)).slice(4, 4 + n), a);
    }
    return out;
  }
  async info() {
    const v = await this.ask([1]), layers = (await this.ask([0x11]))[1], macros = (await this.ask([0x0c]))[1], m = await this.ask([0x0d]);
    return { protocol: v[1] << 8 | v[2], layers, macros, macroSize: m[1] << 8 | m[2] };
  }
  async readKeys(layers) {
    const b = await this.#block(0x12, layers * PER_LAYER * 2);
    return Uint16Array.from({ length: b.length / 2 }, (_, i) => b[2 * i] << 8 | b[2 * i + 1]);
  }
  async writeKey(i, code) {
    const layer = Math.floor(i / PER_LAYER), at = i % PER_LAYER;
    await this.ask([5, layer, Math.floor(at / COLS), at % COLS, code >> 8, code & 255], 6);
  }
  readMacros(size) { return this.#block(0x0e, size); }
  // While the last byte is not zero the firmware plays no macro, so a write that stops halfway cannot type rubbish.
  async writeMacros(data) {
    const last = data.length - 1, put = (a, part) => this.ask([0x0f, a >> 8, a & 255, part.length, ...part], 4 + part.length);
    await put(last, [0xff]);
    for (let a = 0; a < last; a += CHUNK) await put(a, [...data.slice(a, Math.min(a + CHUNK, last))]);
    await put(last, [0]);
  }
  async get(channel, id) { return [...(await this.ask([8, channel, id], 3)).slice(3, 5)]; }
  set(channel, id, value) { return this.ask([7, channel, id, ...value], 3); }
  commit(channel) { return this.ask([9, channel], 2); }
  async readLight() {
    const out = {}; for (const [k, id] of Object.entries(LIGHT)) { const v = await this.get(3, id); out[k] = k === "color" ? v : v[0]; } return out;
  }
  async readFeatures() { const out = {}; for (const [k, id] of Object.entries(FEATURES)) out[k] = (await this.get(0, id))[0]; return out; }
  setLight(k, v) { return this.set(3, LIGHT[k], [].concat(v)); }
  setFeature(k, v) { return this.set(0, FEATURES[k], [v]); }

  async readAll() {
    const info = await this.info();
    if (info.layers < 1 || info.layers > 32) throw new KbError("err_device");
    return { info, keys: await this.readKeys(info.layers), macros: await this.readMacros(info.macroSize), light: await this.readLight(), features: await this.readFeatures() };
  }
  /** Writes what differs, stores it, reads everything back and compares. */
  async save(have, want) {
    for (let i = 0; i < want.keys.length; i++) if (want.keys[i] !== have.keys[i]) await this.writeKey(i, want.keys[i]);
    if (!equal(want.macros, have.macros)) await this.writeMacros(want.macros);
    // Bluetooth is slow, so only what differs is written. The preview has put the other values in place already.
    const all = !this.device.bluetooth, light = Object.keys(LIGHT).filter((k) => all || String(want.light[k]) !== String(have.light[k])), features = Object.keys(FEATURES).filter((k) => all || want.features[k] !== have.features[k]);
    for (const k of light) await this.setLight(k, want.light[k]);
    if (light.length) await this.commit(3);
    for (const k of features) await this.setFeature(k, want.features[k]);
    if (features.length) await this.commit(0);
    const now = await this.readAll();
    if (!same(now, want)) throw Object.assign(new KbError("err_verify"), { now });
    return now;
  }
}
/** Brightness is scaled inside the firmware and may come back a step or two lower. */
export function same(a, b) {
  return equal(a.keys, b.keys) && equal(a.macros, b.macros) && Object.keys(FEATURES).every((k) => a.features[k] === b.features[k]) &&
    Math.abs(a.light.brightness - b.light.brightness) <= 2 && a.light.effect === b.light.effect && a.light.speed === b.light.speed && equal(a.light.color, b.light.color);
}
export const copy = (s) => ({ info: s.info, keys: s.keys.slice(), macros: s.macros.slice(), light: { ...s.light, color: [...s.light.color] }, features: { ...s.features } });
