import { BOOT, FIRMWARE, Bootloader, FlashError, checkFirmware, readHex } from "./flash.js";
import { TEXT } from "./i18n.js";
const $ = (id) => document.getElementById(id);
let lang = (navigator.language || "vi").startsWith("vi") ? "vi" : "en", busy = false, last = ["", false];
const t = (k) => TEXT[lang][k] ?? k;
const say = (key, warn = false) => { last = [key, warn]; $("result").textContent = key ? t(key) : ""; $("result").classList.toggle("warn", warn); };
function draw() {
  document.documentElement.lang = lang; for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
  $("go").disabled = busy || !$("agree").checked || !navigator.hid; say(...last);
}
async function flash() {
  let list; try { list = await navigator.hid.requestDevice({ filters: [BOOT] }); } catch { return; }
  const device = list.find((d) => d.vendorId === BOOT.vendorId && d.productId === BOOT.productId);
  if (!device) { say("f_none", true); return; }
  const boot = new Bootloader(device); busy = true; $("detail").textContent = ""; say("fw_checking"); draw();
  let writing = false;
  try {
    const file = await fetch("firmware/" + FIRMWARE.name, { cache: "no-cache" }); if (!file.ok) throw new FlashError("f_open", file.status);
    const data = readHex(await file.text()); await checkFirmware(data);
    await boot.open(); const { chip, level } = await boot.info(); $("detail").textContent = `${chip}, 64 KB, CS${level}`;
    writing = true; say("fw_writing"); $("bar").hidden = false; $("bar").value = 0;
    await boot.write(data, (p) => { $("bar").value = p; if (p === 1) say("fw_verifying"); });
    await boot.restart(); say("fw_done");
  } catch (e) {
    console.error(e); $("detail").textContent += ` ${e.message}`;
    say(e instanceof FlashError && !writing ? e.code : writing ? "f_retry" : "f_open", true);
  }
  await boot.close(); $("bar").hidden = true; busy = false; draw();
}
$("lang").append(...Object.entries(TEXT).map(([k, v]) => new Option(v.lang, k, false, k === lang))); $("lang").onchange = (e) => { lang = e.target.value; draw(); };
$("agree").onchange = draw; $("go").onclick = flash;
addEventListener("beforeunload", (e) => { if (busy) e.preventDefault(); });
if (!navigator.hid) last = ["nohid", true];
draw();
