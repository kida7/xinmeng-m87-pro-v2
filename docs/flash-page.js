import { BOOT, FIRMWARE, KEYBOARD, Bootloader, FlashError, checkFirmware, enterBootloader, kind, readHex, version } from "./flash.js";
import { Board, isBoard } from "./protocol.js";
import { TEXT } from "./i18n.js";
const $ = (id) => document.getElementById(id), isBoot = (d) => d.vendorId === BOOT.vendorId && d.productId === BOOT.productId;
let lang = (navigator.language || "vi").startsWith("vi") ? "vi" : "en", busy = false, waiting = false, again = false,   // again: the newest version is on it already, write it anyway
  last = ["", false];
const t = (k) => TEXT[lang][k] ?? k;
const say = (key, warn = false) => { last = [key, warn]; $("result").textContent = key ? t(key) : ""; $("result").classList.toggle("warn", warn); };
function draw() {
  document.documentElement.lang = lang; for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
  $("go").textContent = t(waiting ? "fw_continue" : again ? "fw_same_go" : "fw_go"); $("result").classList.toggle("next", waiting); $("go").disabled = busy || !$("agree").checked || !navigator.hid; say(...last);
}
/** The bootloader is another USB device, so the browser may ask for permission once more. */
async function findBoot() {
  for (let n = 0; n < 24; n++) { const d = (await navigator.hid.getDevices()).find(isBoot); if (d) return d; await new Promise((r) => setTimeout(r, 250)); }
  return null;
}
async function write(device) {
  const boot = new Bootloader(device); let writing = false; waiting = again = false; say("fw_checking");
  try {
    const file = await fetch("firmware/" + FIRMWARE.name, { cache: "no-cache" }); if (!file.ok) throw new FlashError("f_open", file.status);
    const data = readHex(await file.text()); await checkFirmware(data);
    await boot.open(); const { chip, level } = await boot.info(); $("detail").textContent = `${chip}, 64 KB, CS${level}, v${FIRMWARE.version}`;
    writing = true; say("fw_writing"); $("bar").hidden = false; $("bar").value = 0;
    await boot.write(data, (p) => { $("bar").value = p; if (p === 1) say("fw_verifying"); });
    await boot.restart(); say("fw_done");
  } catch (e) {
    console.error(e); $("detail").textContent += ` ${e.message}`; waiting = writing;
    say(e instanceof FlashError && !writing ? e.code : writing ? "f_retry" : "f_open", true);
  }
  await boot.close(); $("bar").hidden = true;
}
async function go() {
  let list; try { list = await navigator.hid.requestDevice({ filters: waiting ? [BOOT] : [BOOT, KEYBOARD] }); } catch { return; }
  busy = true; $("detail").textContent = ""; $("stock").hidden = true; draw();
  const what = kind(list);
  if (what === "none") { waiting = false; say("f_none", true); }   // next time offer every keyboard again
  if (what === "stock") { say("f_stock", true); $("stock").hidden = false; }
  if (what === "boot") await write(list.find(isBoot));
  if (what === "qmk") {
    const board = new Board(list.find(isBoard));
    try {
      say("fw_entering"); await board.open(); const now = await version(board); $("detail").textContent = now ? `v${now} → v${FIRMWARE.version}` : "";
      if (!now) { say("f_old", true); waiting = true; } else if (now === FIRMWARE.version && !again) { again = true; say("fw_same"); } else {
        await enterBootloader(board); const boot = await findBoot();
        if (boot) await write(boot); else { waiting = true; say("fw_again", true); }
      }
    } catch (e) { console.error(e); $("detail").textContent += ` ${e.message}`; say("f_open", true); }
    await board.close().catch(() => {});
  }
  busy = false; draw();
}
$("lang").append(...Object.entries(TEXT).map(([k, v]) => new Option(v.lang, k, false, k === lang))); $("lang").onchange = (e) => { lang = e.target.value; draw(); };
$("agree").onchange = draw; $("go").onclick = go;
addEventListener("beforeunload", (e) => { if (busy) e.preventDefault(); });
if (!navigator.hid) last = ["nohid", true];
else navigator.hid.getDevices().then((l) => { if (l.some(isBoot) && !busy) { waiting = true; $("agree").checked = true; say("fw_left", true); draw(); } });   // a keyboard left in update mode
draw();
