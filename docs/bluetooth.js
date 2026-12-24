// A keyboard on Bluetooth, reached through a small program on this computer (m87-bluetooth.cmd installs it): a browser cannot switch keyboard LEDs itself.
// BluetoothDevice looks like a WebHID device, so Board needs no second code path. No DOM is needed to load this, so Node can test it.
import { FILTER, KbError } from "./protocol.js";
const BASE = "http://127.0.0.1:18087/"; export const HELPER = BASE + "ask", SCHEME = "m87-bluetooth:start";
const get = (...a) => fetch(...a);
/** Any answer will do, older versions of the program do not know /hello. */
export const running = (ms, fetcher = get) => fetcher(BASE + "hello", { cache: "no-store", signal: AbortSignal.timeout(ms) }).then(() => true, () => false);
/** Waits for the program. One attempt may take long: Chrome could be asking for permission. */
export async function arrives(ms, { each = 3000, pause = 300, stop = () => false, fetcher } = {}) {
  for (const end = Date.now() + ms; Date.now() < end && !stop();) { if (await running(each, fetcher)) return true; await new Promise((r) => setTimeout(r, pause)); }
  return false;
}
/** Asks the browser to start the program. Nothing happens if it is not installed, and the page is not told. A frame, so the page itself does not navigate. */
export function launch() { const f = document.createElement("iframe"); f.hidden = true; f.src = SCHEME; document.body.append(f); setTimeout(() => f.remove(), 30000); }
/** Chrome was told not to let this page reach programs on this computer. */
export async function denied() {
  for (const name of ["loopback-network", "local-network-access"]) try { if ((await navigator.permissions.query({ name })).state === "denied") return true; } catch { /* name not known here */ }
  return false;
}
export class BluetoothDevice extends EventTarget {
  bluetooth = true; opened = false; productId = FILTER.productId; vendorId = FILTER.vendorId;
  collections = [{ usagePage: FILTER.usagePage, usage: FILTER.usage }];
  /** wake: starts the program again when it has ended, true if it runs */
  constructor(fetcher = get, wake = async () => false) { super(); Object.assign(this, { fetcher, wake }); }
  async open() { this.opened = true; } async close() { this.opened = false; }
  async sendReport(id, data) {
    const body = [...data].map((v) => v.toString(16).padStart(2, "0")).join(""), send = () => this.fetcher(HELPER, { method: "POST", body, cache: "no-store" });
    let r; try { r = await send(); } catch { if (!await this.wake()) throw new KbError("bt_helper"); try { r = await send(); } catch { throw new KbError("bt_helper"); } }
    const text = await r.text();
    if (!r.ok) throw new KbError({ none: "bt_none", old: "bt_old", silent: "bt_silent" }[text] ?? "err_lost");
    const d = Uint8Array.from(text.match(/../g), (h) => parseInt(h, 16));
    this.dispatchEvent(Object.assign(new Event("inputreport"), { data: new DataView(d.buffer) }));
  }
}
