// Writes the firmware through the Sonix ROM bootloader (0C45:7040). No DOM here, so Node can test it.
// Protocol as in SonixQMK/SonixFlasherC: 64 byte feature reports, [command, AA, 55, 0, ...], the answer has FA FA FA FA at 4.
import { isBoard } from "./protocol.js";
export const BOOT = { vendorId: 0x0c45, productId: 0x7040 };
export const FIRMWARE = { name: "m87-pro-v2-v1.3.0.hex", version: "1.3.0", sha256: "dc1ed34e4a1b60ba02269430c59aaf7be461ad901198b2608693f2e90a143e74", size: 65536 };
const VERSION = 1, SECURITY = 3, PROGRAM = 5, CHECKSUM = 6, RESTART = 7, SIZE = 64;
export class FlashError extends Error { constructor(code, detail = "") { super(`${code} ${detail}`); this.code = code; } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), hex = (v) => "0x" + v.toString(16).padStart(4, "0");
export function checksum(b) { let s = 0; for (let i = 0; i < b.length; i += 2) s = s + (b[i] | (b[i + 1] ?? 0) << 8) & 0xffff; return s; }

/** Intel HEX to the full 64 KB image. Any damaged, missing or overlapping line is an error. */
export function readHex(text) {
  const out = new Uint8Array(FIRMWARE.size), seen = new Uint8Array(FIRMWARE.size), bad = (n) => { throw new FlashError("f_file", `line ${n + 1}`); };
  let base = 0, ended = false;
  text.trim().split(/\r?\n/).forEach((line, n) => {
    if (ended || !/^:([0-9A-F]{2}){5,}$/i.test(line)) bad(n);
    const r = Uint8Array.from(line.slice(1).match(/../g), (h) => parseInt(h, 16)), size = r[0], type = r[3];
    if (r.length !== size + 5 || r.reduce((a, v) => a + v & 255, 0)) bad(n);
    if (type === 1) ended = true;
    else if (type === 4 && size === 2) base = (r[4] << 8 | r[5]) * 65536;
    else if (type === 0) for (let i = 0; i < size; i++) { const at = base + (r[1] << 8 | r[2]) + i; if (at >= out.length || seen[at]) bad(n); out[at] = r[4 + i]; seen[at] = 1; }
    else bad(n);
  });
  if (!ended || seen.includes(0)) throw new FlashError("f_file", "incomplete");
  return out;
}
export async function checkFirmware(b) {
  const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((v) => v.toString(16).padStart(2, "0")).join("");
  if (b.length !== FIRMWARE.size || sum !== FIRMWARE.sha256) throw new FlashError("f_file");
}
export const KEYBOARD = { vendorId: 0x0c45, productId: 0x8006 };
const ENTER = [0x0b, 0x4d, 0x38, 0x37];
/** What the chosen device is: boot (ready to write), qmk, stock, or none. */
export function kind(list) {
  if (list.some((d) => d.vendorId === BOOT.vendorId && d.productId === BOOT.productId)) return "boot";
  if (list.some(isBoard)) return "qmk";
  return list.some((d) => d.vendorId === KEYBOARD.vendorId && d.productId === KEYBOARD.productId) ? "stock" : "none";
}
/** Firmware version, or null when it is too old to know the update command (v1.0.0 and qpneruy's). */
export async function version(board) {
  try { return [...(await board.ask([...ENTER, 0], 5)).slice(5, 8)].join("."); } catch (e) { if (e.code === "err_unsupported") return null; throw e; }
}
export const enterBootloader = (board) => board.ask([...ENTER, 1], 5);
export class Bootloader {
  constructor(device, pause = 1000) { this.device = device; this.pause = pause; }
  async open() { if (!this.device.opened) await this.device.open(); }
  async close() { if (this.device.opened) await this.device.close().catch(() => {}); }
  send(data) { const out = new Uint8Array(SIZE); out.set(data); return this.device.sendFeatureReport(0, out); }
  async answer(cmd) {
    let error;
    for (let n = 0; n < 20; n++) {                                       // it does not answer while it is busy
      let v; try { v = await this.device.receiveFeatureReport(0); } catch (e) { error = e; await wait(100); continue; }
      let b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
      if (b.length === SIZE + 1 && b[0] === 0) b = b.subarray(1);        // some systems put the report number first
      if (b[0] !== cmd || b[1] !== 0xaa || b[2] !== 0x55) throw Object.assign(new FlashError("f_answer", [...b.slice(0, 8)].join(" ")), { got: b[0] });
      if (b.subarray(4, 8).some((x) => x !== 0xfa)) throw new FlashError("f_refused", [...b.slice(0, 8)].join(" "));
      return b.slice();
    }
    throw new FlashError("f_silent", error?.message);
  }
  async ask(cmd, ...rest) { await this.send([cmd, 0xaa, 0x55, 0, ...rest]); return this.answer(cmd); }
  /** After an interrupted write every report still counts as data, until the announced number has come. Fill it up; the real write follows. */
  async #unstick() {
    for (let n = 0; n < FIRMWARE.size / SIZE + 8; n++) try { return await this.ask(VERSION); } catch (e) { if (e.got !== PROGRAM) throw e; }
    throw new FlashError("f_answer", "stuck");
  }
  /** Only the chip this firmware was made for is accepted. */
  async info() {
    const b = await this.ask(VERSION).catch((e) => { if (e.got === PROGRAM) return this.#unstick(); throw e; }), level = { 0x0000: 0, 0xffff: 0, 0x5a5a: 1, 0xa5a5: 2, 0x55aa: 3 }[b[14] | b[15] << 8];
    if (b[8] !== 32 || b[9] !== 3) throw new FlashError("f_chip", `${b[8]}.${b[9]}.${b[11]}`);
    if (level === undefined) throw new FlashError("f_chip", "security");
    return { chip: "SN32F24XB", level };
  }
  async checksum() { const b = await this.ask(CHECKSUM); return b[8] | b[9] << 8; }
  async write(data, progress = () => {}) {
    const { level } = await this.info(), want = checksum(data), count = data.length / SIZE;
    if (level !== 0) { await this.ask(SECURITY, 0, 0, 0, 0); await wait(this.pause); }
    await this.ask(PROGRAM, 0, 0, 0, 0, count & 255, count >> 8, 0, 0);
    for (let i = 0; i < count; i++) { await this.send(data.subarray(i * SIZE, (i + 1) * SIZE)); if (i % 16 === 15) progress((i + 1) / count); }
    const b = await this.answer(PROGRAM);
    if (data.subarray(-4).some((v, i) => v !== b[60 + i])) throw new FlashError("f_verify", "last block");
    if ((b[8] | b[9] << 8) !== want) throw new FlashError("f_verify", `${hex(b[8] | b[9] << 8)} ${hex(want)}`);
    await wait(this.pause);
    const now = await this.checksum(); if (now !== want) throw new FlashError("f_verify", `${hex(now)} ${hex(want)}`);
    return want;
  }
  async restart() { try { await this.send([RESTART, 0xaa, 0x55]); } catch { /* it leaves the bus at once */ } }
}
