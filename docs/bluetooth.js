// A keyboard on Bluetooth, reached through m87-bluetooth.cmd on this computer: a browser cannot switch keyboard LEDs itself.
// Looks like a WebHID device, so Board needs no second code path. No DOM here, so Node can test it.
import { FILTER, KbError } from "./protocol.js";
export const HELPER = "http://127.0.0.1:18087/ask";
export class BluetoothDevice extends EventTarget {
  bluetooth = true; opened = false; productId = FILTER.productId; vendorId = FILTER.vendorId;
  collections = [{ usagePage: FILTER.usagePage, usage: FILTER.usage }];
  constructor(fetcher = (...a) => fetch(...a)) { super(); this.fetcher = fetcher; }
  async open() { this.opened = true; } async close() { this.opened = false; }
  async sendReport(id, data) {
    let r; const body = [...data].map((v) => v.toString(16).padStart(2, "0")).join("");
    try { r = await this.fetcher(HELPER, { method: "POST", body, cache: "no-store" }); } catch { throw new KbError("bt_helper"); }
    const text = await r.text();
    if (!r.ok) throw new KbError({ none: "bt_none", old: "bt_old", silent: "bt_silent" }[text] ?? "err_lost");
    const d = Uint8Array.from(text.match(/../g), (h) => parseInt(h, 16));
    this.dispatchEvent(Object.assign(new Event("inputreport"), { data: new DataView(d.buffer) }));
  }
}
