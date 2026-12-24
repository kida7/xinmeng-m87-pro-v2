import { BOOT, FIRMWARE, KEYBOARD, Bootloader, FlashError, checkFirmware, enterBootloader, kind, readHex, version } from "./flash.js";
import { AirUpdate } from "./air.js";
import { Board, DONGLE, isBoard, isDongle, same } from "./protocol.js";
import { TEXT } from "./i18n.js";
const $ = (id) => document.getElementById(id), isBoot = (d) => d.vendorId === BOOT.vendorId && d.productId === BOOT.productId;
let lang = (navigator.language || "vi").startsWith("vi") ? "vi" : "en", busy = false, waiting = false, again = false, kept = null, air = false,   // kept: settings to put back; air: an update over the receiver was cut short
    // again: the newest version is on it already, write it anyway
  last = ["", false];
const t = (k) => TEXT[lang][k] ?? k;
const say = (key, warn = false) => { last = [key, warn]; $("result").textContent = key ? t(key) : ""; $("result").classList.toggle("warn", warn); };
function draw() {
  $("lang").replaceChildren(...Object.entries(TEXT).map(([k, v]) => { const b = Object.assign(document.createElement("button"), { textContent: k.toUpperCase(), title: v.lang, onclick() { lang = k; draw(); } }); b.setAttribute("aria-pressed", k === lang); return b; }));
  document.documentElement.lang = lang; for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
  $("go").textContent = t(waiting || air ? "fw_continue" : again ? "fw_same_go" : "fw_go"); $("result").classList.toggle("next", waiting || air); $("go").disabled = busy || !$("agree").checked || !navigator.hid; say(...last);
}
/** The bootloader is another USB device, so the browser may ask for permission once more. */
async function findBoot() {
  for (let n = 0; n < 24; n++) { const d = (await navigator.hid.getDevices()).find(isBoot); if (d) return d; await new Promise((r) => setTimeout(r, 250)); }
  return null;
}
async function firmware() {
  const file = await fetch("firmware/" + FIRMWARE.name, { cache: "no-cache" }); if (!file.ok) throw new FlashError("f_open", file.status);
  const data = readHex(await file.text()); await checkFirmware(data); return data;
}
/** A new firmware starts with the default settings, so the old ones are written back. find: gives the restarted keyboard's device. */
async function putBack(find) {
  if (!kept) return say("fw_done");
  say("fw_settings"); const until = Date.now() + 40000;
  for (;;) {
    let board; try {
      const device = await find(); if (!device) throw new Error("not back yet");
      board = new Board(device); await board.open(); await version(board); const now = await board.readAll();
      if (now.keys.length !== kept.keys.length || now.macros.length !== kept.macros.length) break;
      if (!same(now, kept) || now.light.brightness !== kept.light.brightness) await board.save(now, kept);
      kept = null; return say("fw_done_kept");
    } catch (e) { if (Date.now() > until) { console.error(e); break; } await new Promise((r) => setTimeout(r, 700)); } finally { await board?.close().catch(() => {}); }
  }
  say("fw_done_lost", true);
}
/** Over the 2.4G receiver: the keyboard rewrites itself, see air.js. */
async function overAir(device) {
  const board = new Board(device), update = new AirUpdate(board); let writing = false;
  try {
    say("fw_checking"); await board.open(); const data = await firmware(), state = await update.state(3000);
    if (!state) {
      const now = await version(board); $("detail").textContent = now ? `v${now} → v${FIRMWARE.version}` : ""; if (!now) throw new FlashError("a_old");
      if (now === FIRMWARE.version && !again) { again = true; return say("fw_same"); }
      say("fw_reading"); kept = await board.readAll(); say("fw_entering");
    }
    await update.start(); writing = true; again = false; say("fw_air"); $("bar").hidden = false; $("bar").value = 0;
    await update.write(data, (p) => { $("bar").value = p; }); writing = air = false; await update.restart(); await board.close(); $("bar").hidden = true;
    await putBack(async () => device);
  } catch (e) { console.error(e); $("detail").textContent += ` ${e.message}`; air = writing; say(writing ? "a_retry" : e instanceof FlashError ? e.code : e.code === "err_silent" ? "a_silent" : "f_open", true); }
  finally { await board.close().catch(() => {}); $("bar").hidden = true; }
}
async function write(device) {
  const boot = new Bootloader(device); let writing = false; waiting = again = false; say("fw_checking");
  try {
    const data = await firmware(); await boot.open(); const { chip, level } = await boot.info(); $("detail").textContent = `${chip}, 64 KB, CS${level}, v${FIRMWARE.version}`;
    writing = true; say("fw_writing"); $("bar").hidden = false; $("bar").value = 0;
    await boot.write(data, (p) => { $("bar").value = p; if (p === 1) say("fw_verifying"); });
    await boot.restart(); await boot.close(); $("bar").hidden = true; writing = false;
    await putBack(async () => (await navigator.hid.getDevices()).find((d) => isBoard(d) && !isDongle(d)));
  } catch (e) {
    console.error(e); $("detail").textContent += ` ${e.message}`; waiting = writing;
    say(e instanceof FlashError && !writing ? e.code : writing ? "f_retry" : "f_open", true);
  }
  await boot.close(); $("bar").hidden = true;
}
async function go() {
  let list; try { list = await navigator.hid.requestDevice({ filters: waiting ? [BOOT] : air ? [DONGLE] : [BOOT, KEYBOARD, DONGLE] }); } catch { return; }
  busy = true; $("detail").textContent = ""; $("stock").hidden = true; draw();
  const over = list.find((d) => isBoard(d) && isDongle(d)); if (over) { await overAir(over); busy = false; return draw(); }
  const what = kind(list);
  if (what === "none") { waiting = false; say("f_none", true); }   // next time offer every keyboard again
  if (what === "stock") { say("f_stock", true); $("stock").hidden = false; }
  if (what === "boot") await write(list.find(isBoot));
  if (what === "qmk") {
    const board = new Board(list.find(isBoard));
    try {
      say("fw_entering"); await board.open(); const now = await version(board); $("detail").textContent = now ? `v${now} → v${FIRMWARE.version}` : "";
      if (!now) { say("f_old", true); waiting = true; } else if (now === FIRMWARE.version && !again) { again = true; say("fw_same"); } else {
        again = false; say("fw_reading"); kept = await board.readAll(); say("fw_entering"); await enterBootloader(board); const boot = await findBoot();
        if (boot) await write(boot); else { waiting = true; say("fw_again", true); }
      }
    } catch (e) { console.error(e); $("detail").textContent += ` ${e.message}`; say("f_open", true); }
    await board.close().catch(() => {});
  }
  busy = false; draw();
}

$("agree").onchange = draw; $("go").onclick = go;
addEventListener("beforeunload", (e) => { if (busy) e.preventDefault(); });
if (!navigator.hid) last = ["nohid", true];
else navigator.hid.getDevices().then((l) => { if (l.some(isBoot) && !busy) { waiting = true; $("agree").checked = true; say("fw_left", true); draw(); } });   // a keyboard left in update mode
draw();
