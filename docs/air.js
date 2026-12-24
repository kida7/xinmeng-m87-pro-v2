// Firmware update over the 2.4G receiver. No DOM here, so Node can test it.
// The keyboard copies a small updater into RAM and rewrites itself. It clears a mark at the end of its flash first and sets it again only
// after the checksum of everything matched. Without the mark the chip starts its USB bootloader, so a broken update is repaired with the cable.
import { FlashError } from "./flash.js";
const SECTOR = 64, GROUP = 16, END = 0xf7c0, START = [0x0b, 0x4d, 0x38, 0x37, 3], pause = (ms) => new Promise((r) => setTimeout(r, ms));
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
export function crc32(b) { let c = ~0; for (const v of b) c = TABLE[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; }
const le = (v, n) => Array.from({ length: n }, (_, i) => v >>> 8 * i & 255), num = (b, at, n) => { let v = 0; for (let i = n; i--;) v = v * 256 + b[at + i]; return v; };

export class AirUpdate {
  /** patience: how long to keep asking while the radio is silent. */
  constructor(board, { patience = 60000, slow = 1500 } = {}) { Object.assign(this, { board, patience, slow }); }
  async #ask(bytes, match, { slow = false, patience = this.patience } = {}) {
    const until = Date.now() + patience, usual = this.board.timeout;
    for (;;) {
      if (slow) this.board.timeout = Math.max(usual, this.slow);
      try { return await this.board.ask(bytes, match); }
      catch (e) { if (e.code !== "err_silent" || Date.now() > until) throw e; } finally { this.board.timeout = usual; }
    }
  }
  /** null: the application is running. Otherwise the updater is, with the application intact or not. */
  async state(patience = 0) {
    try { const b = await this.#ask([0xf0], 1, { patience }); if (b[1] !== 0x55 || b[2] !== 1) throw new FlashError("f_answer"); return { intact: b[3] === 1 }; }
    catch (e) { if (e.code === "err_unsupported") return null; throw e; }
  }
  async start() {
    if (await this.state(3000)) return;
    let b; try { b = await this.#ask(START, 5, { patience: 3000 }); }
    catch (e) { if (e.code === "err_unsupported") throw new FlashError("a_old"); if (e.code !== "err_silent") throw e; }   // silent: the answer got lost, it may have started
    if (b?.[5] === 1) throw new FlashError("a_battery");
    if (b?.[5] === 2) throw new FlashError("a_mode");
    for (let n = 0; n < 20; n++) { await pause(200); if (await this.state().catch((e) => { if (e.code !== "err_silent") throw e; })) return; }
    throw new FlashError("a_start");
  }
  /** image: the whole 64 KB file. Groups that are the same already are skipped, so a stopped update goes on where it was. */
  async write(image, progress = () => {}) {
    if (image.length !== 65536 || num(image, 0xfffc, 4) !== 0xaaaa5555 || image.subarray(END, 0xfffc).some((v) => v)) throw new FlashError("f_file");
    let end = END; while (end && !image[end - 1]) end--;
    const sectors = Math.ceil(end / SECTOR), app = image.subarray(0, sectors * SECTOR);
    for (let round = 0; round < 3; round++) {
      for (let s = 0; s < sectors; s += GROUP) {
        const n = Math.min(GROUP, sectors - s), part = app.subarray(s * SECTOR, (s + n) * SECTOR), crc = crc32(part);
        if (num(await this.#ask([0xf3, ...le(s, 2), ...le(n, 2)], 5), 5, 4) !== crc) await this.#group(s, n, part, crc);
        progress((s + n) / sectors);
      }
      const end = await this.#ask([0xf4, ...le(sectors, 2), ...le(crc32(app), 4)], 3, { slow: true });
      if (end[3] === 0) return;
      if (end[3] === 3) break;
    }
    throw new FlashError("a_verify");
  }
  async #group(s, n, part, crc) {
    for (let t = 0; t < 5; t++) {
      for (let a = 0; a < part.length; a += 28) { const d = part.subarray(a, a + 28); await this.#ask([0xf1, ...le(a, 2), d.length, ...d], 4); }
      const status = (await this.#ask([0xf2, ...le(s, 2), n, ...le(crc, 4)], 4, { slow: true }))[4];
      if (status === 0) return;
      if (status === 1) break;
    }
    throw new FlashError("a_verify");
  }
  async restart() { try { await this.#ask([0xf5], 1, { patience: 1000 }); } catch (e) { if (!["err_silent", "err_unsupported"].includes(e.code)) throw e; } }   // silent: it has gone already
}
