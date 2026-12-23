// A keyboard in memory that answers like the firmware. Used by the demo button and by the tests.
import { factoryKeys } from "./keys.js";
import { FILTER, PER_LAYER } from "./protocol.js";
export class DemoDevice extends EventTarget {
  constructor({ drop = 0 } = {}) {
    super();
    Object.assign(this, { vendorId: FILTER.vendorId, productId: FILTER.productId, productName: "Demo", opened: false, drop, sent: 0,
      collections: [{ usagePage: FILTER.usagePage, usage: FILTER.usage }], mem: new Uint8Array(4 * PER_LAYER * 2), macros: new Uint8Array(167), commits: [],
      values: { 3: { 1: [180, 0], 2: [6, 0], 3: [127, 0], 4: [150, 255] }, 0: { 1: [1], 2: [1], 3: [1], 4: [1], 5: [0], 6: [160], 7: [5], 8: [0], 9: [0], 10: [1], 11: [1], 12: [0], 13: [0] } } });
    factoryKeys(4).forEach((c, i) => this.mem.set([c >> 8, c & 255], 2 * i));
  }
  async open() { this.opened = true; } async close() { this.opened = false; }
  async sendReport(id, data) {
    if (id !== 0 || data.length !== 32) throw new Error("bad report");
    if (this.drop && ++this.sent % this.drop === 0) return;                 // a lost packet
    const d = data.slice(), at = d[1] << 8 | d[2], n = d[3];
    if (d[0] === 1) d.set([0, 13], 1);
    else if (d[0] === 0x11) d[1] = 4; else if (d[0] === 0x0c) d[1] = 16; else if (d[0] === 0x0d) d.set([0, 167], 1);
    else if (d[0] === 0x12) d.set(this.mem.slice(at, at + n), 4);
    else if (d[0] === 0x0e) d.set(this.macros.slice(at, at + n), 4);
    else if (d[0] === 0x0f) this.macros.set(d.slice(4, 4 + n), at);
    else if (d[0] === 5) this.mem.set([d[4], d[5]], (d[1] * PER_LAYER + d[2] * 17 + d[3]) * 2);
    else if (d[0] === 8 && this.values[d[1]]?.[d[2]]) d.set(this.values[d[1]][d[2]], 3);
    else if (d[0] === 7 && this.values[d[1]]?.[d[2]]) this.values[d[1]][d[2]] = [d[3], d[4]].slice(0, d[1] === 3 ? 2 : 1);
    else if (d[0] === 9) this.commits.push(d[1]);
    else d[0] = 0xff;
    setTimeout(() => this.dispatchEvent(Object.assign(new Event("inputreport"), { data: new DataView(d.buffer) })), 0);
  }
}
