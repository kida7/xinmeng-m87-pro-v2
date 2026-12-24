// A pretend M87 behind the 2.4G receiver: the demo keyboard's settings plus the updater, as the firmware does it. Runs in Node and in a page.
export function airKeyboard(DemoDevice, { version = [1, 3, 0], next = [1, 3, 1], battery = 0, lose = () => false } = {}) {
  let d = new DemoDevice(), app = true, buffer = new Uint8Array(1024); const flash = new Uint8Array(65536).fill(9); flash.set([0x55, 0x55, 0xaa, 0xaa], 0xfffc);
  const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; }, num = (b, a, n) => { let v = 0; for (let i = n; i--;) v = v * 256 + b[a + i]; return v; };
  const intact = () => num(flash, 0xfffc, 4) === 0xaaaa5555, me = new EventTarget();
  const say = (b) => { if (!lose()) setTimeout(() => me.dispatchEvent(Object.assign(new Event("inputreport"), { data: new DataView(b.buffer) })), 0); };
  const wire = () => d.addEventListener("inputreport", (e) => say(new Uint8Array(e.data.buffer))); wire();
  return Object.assign(me, { vendorId: 0x05ac, productId: 0x024f, opened: false, flash, writes: 0, silent: false, settings: () => d, running: () => app, intact,
    collections: [{ usagePage: 0xff60, usage: 0x61, outputReports: [{ items: [{ reportSize: 8, reportCount: 32 }] }] }],
    async open() { this.opened = true; }, async close() { this.opened = false; },
    async sendReport(id, x) {
      if (this.silent || lose()) return; const b = new Uint8Array(x), at = b[1] | b[2] << 8;
      if (app) {
        if (b[0] === 0x0b && b[4] === 0) { b.set(version, 5); return say(b); }
        if (b[0] === 0x0b && b[4] === 3 && version[1] >= 3) { b[5] = battery; if (!battery) app = false; return say(b); }
        return d.sendReport(id, b);
      }
      if (b[0] === 0xf0) b.set([0x55, 1, +intact()], 1);
      else if (b[0] === 0xf1) buffer.set(b.subarray(4, 4 + b[3]), at);
      else if (b[0] === 0xf2) {
        const n = b[3] * 64; if (at * 64 + n > 0xf7c0) b[4] = 1; else if (crc(buffer.subarray(0, n)) !== num(b, 4, 4)) b[4] = 2; else { flash.fill(0, 0xffc0); flash.set(buffer.subarray(0, n), at * 64); this.writes++; b[4] = 0; }
      } else if (b[0] === 0xf3) { let c = crc(flash.subarray(at * 64, (at + (b[3] | b[4] << 8)) * 64)); for (let i = 0; i < 4; i++) b[5 + i] = c >>> 8 * i; }
      else if (b[0] === 0xf4) { if (crc(flash.subarray(0, at * 64)) !== num(b, 3, 4)) b[3] = 2; else { flash.set([0x55, 0x55, 0xaa, 0xaa], 0xfffc); b[3] = 0; } }
      else if (b[0] === 0xf5) { app = intact(); version = next; d = new DemoDevice(); wire(); }   // new firmware, default settings
      else b[0] = 0xff;
      say(b);
    } });
}
