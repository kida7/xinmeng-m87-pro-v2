import test from "node:test"; import assert from "node:assert/strict";
import { Board, copy, same, PER_LAYER, FEATURES } from "../docs/protocol.js";
import { DemoDevice } from "../docs/demo.js";
import { KEYS, GROUPS, factoryKeys, split, join, label, layerCodes, macroBytes, macroText, macrosIn, macrosOut } from "../docs/keys.js";
import { TEXT } from "../docs/i18n.js";
const start = async (o, b) => { const d = new DemoDevice(o), k = new Board(d, b); await k.open(); return [d, k]; };

test("reads the whole keyboard", async () => {
  const [, k] = await start(), s = await k.readAll();
  assert.deepEqual(s.info, { protocol: 13, layers: 4, macros: 16, macroSize: 167 });
  assert.deepEqual(s.keys, factoryKeys(4)); assert.equal(s.light.effect, 6); assert.equal(s.features.ecoMinutes, 5);
});
test("saves every kind of change, also with lost packets", async () => {
  for (const drop of [0, 7]) {
    const [d, k] = await start({ drop }, { timeout: 15 }), have = await k.readAll(), want = copy(have);
    want.keys[3 * PER_LAYER + 101] = 0x7701; want.keys[17] = 0x0104; want.macros = macrosIn(["hi{Ctrl+C}", "x"], 167).buffer;
    want.light = { brightness: 90, effect: 1, speed: 3, color: [7, 200] }; want.features.socd = 1; want.features.sidelight = 0;
    assert.ok(!same(have, want)); const now = await k.save(have, want);
    assert.ok(same(now, want)); assert.deepEqual(d.commits.slice(-2), [3, 0]); assert.equal(d.macros.at(-1), 0);
  }
});
test("a write the keyboard ignores is reported", async () => {
  const [d, k] = await start(), have = await k.readAll(), want = copy(have); want.keys[0] = 4;
  const send = d.sendReport.bind(d); d.sendReport = (i, b) => { if (b[0] === 5) b[5] ^= 0; const keep = d.mem.slice(); return send(i, b).then(() => { if (b[0] === 5) d.mem = keep; }); };
  await assert.rejects(k.save(have, want), { code: "err_verify" });
});
test("silence and unknown commands give an error", async () => {
  const [d, k] = await start({}, { timeout: 5, tries: 2 }); await assert.rejects(k.ask([0x70]), { code: "err_unsupported" });
  d.sendReport = async () => {}; await assert.rejects(k.info(), { code: "err_silent" });
});
test("87 keys, no two on one position or overlapping", () => {
  assert.equal(KEYS.length, 87); assert.equal(new Set(KEYS.map((k) => k.at)).size, 87);
  for (const a of KEYS) for (const b of KEYS) if (a !== b && a.y === b.y) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x);
  assert.equal(Math.max(...KEYS.map((k) => k.x + k.w)), 18.5);
  for (const k of KEYS) assert.ok(factoryKeys(1)[k.at], "key without a factory code " + k.at);
});
test("key codes survive the editor", () => { for (let c = 0; c < 0x5000; c++) if ((c >> 8 & 31) || c < 0x100) assert.equal(join(split(c)), c); });
test("macro text and bytes", () => {
  for (const s of ["Hello, world!\n", "{Ctrl+Shift+Esc}", "{+Alt}{Tab}{wait 200}{-Alt}", "a{{b}", "{Ctrl+-}", "{F13}{Num +}{Page Up}"]) { const r = macroBytes(s); assert.ok(r.bytes, s + r.error); assert.equal(macroText(r.bytes), s); }
  assert.deepEqual(macroBytes("{Ctrl+C}").bytes, [1, 2, 0xe0, 1, 1, 6, 1, 3, 0xe0]);
  assert.deepEqual(macroBytes("{wait 50}").bytes, [1, 4, 53, 48, 124]);
  for (const s of ["é", "{Foo}", "{Ctrl", "{}"]) assert.ok(macroBytes(s).error, s);
  const list = Array(16).fill(""); list[0] = "one"; list[15] = "{Enter}"; assert.deepEqual(macrosOut(macrosIn(list, 167).buffer, 16), list);
  list[3] = "x".repeat(200); assert.ok(macrosIn(list, 167).full);
});
test("both languages have the same texts and every palette key a name", () => {
  assert.deepEqual(Object.keys(TEXT.vi).sort(), Object.keys(TEXT.en).sort());
  for (const l of ["vi", "en"]) { const t = (k, n) => (TEXT[l][k] ?? k).replace("{n}", n); for (const c of [...Object.values(GROUPS).flat(), ...layerCodes(4)]) assert.doesNotMatch(label(c, t), /^0x/, l + c.toString(16)); for (const f of Object.keys(FEATURES)) assert.ok(TEXT[l]["f_" + f], f); }
});

test("of the receiver's two interfaces only the 32 byte one is the keyboard", async () => {
  const { isBoard, isDongle, DONGLE } = await import("../docs/protocol.js");
  const dev = (n) => ({ ...DONGLE, collections: [{ usagePage: 0xff60, usage: 0x61, outputReports: [{ reportId: 0, items: [{ reportSize: 8, reportCount: n }] }] }] });
  assert.ok(isBoard(dev(32)) && isDongle(dev(32))); assert.ok(!isBoard(dev(64)));
});

const { Bootloader, FIRMWARE, checkFirmware, checksum, enterBootloader, kind, readHex, version } = await import("../docs/flash.js");
const { readFileSync } = await import("node:fs");
const hexText = readFileSync(new URL("../docs/firmware/" + FIRMWARE.name, import.meta.url), "utf8"), firmware = readHex(hexText);
/** Behaves like the ROM bootloader, including the busy time in which it does not answer. */
class DemoBoot {
  opened = true; flash = new Uint8Array(65536).fill(7); level = 0x5a5a; left = 0; reply = null; busy = 0; writes = 0; restarted = false;
  constructor(o = {}) { Object.assign(this, { chip: 3, prefix: false, lose: -1 }, o); }
  async open() {} async close() {}
  async sendFeatureReport(id, d) {
    assert.equal(d.length, 64);
    if (this.left) { const at = 65536 - this.left * 64; if (this.writes++ !== this.lose) this.flash.set(d, at); if (!--this.left) { this.busy = 2; this.say(5, this.flash.slice(-4)); } return; }
    const [cmd, a, b] = d; assert.deepEqual([a, b], [0xaa, 0x55]);
    if (cmd === 3) this.level = d[6] | d[7] << 8;
    if (cmd === 5) { assert.equal(this.level, 0); assert.equal(d[4], 0); this.left = d[8] | d[9] << 8; }
    if (cmd === 7) { this.restarted = true; return; }
    this.say(cmd);
  }
  say(cmd, tail) {
    const r = new Uint8Array(64); r.set([cmd, 0xaa, 0x55, 0, 0xfa, 0xfa, 0xfa, 0xfa]);
    if (cmd === 1) { r[8] = 32; r[9] = this.chip; r[14] = this.level & 255; r[15] = this.level >> 8; } else { const s = checksum(this.flash); r[8] = s & 255; r[9] = s >> 8; }
    if (tail) r.set(tail, 60); this.reply = r;
  }
  async receiveFeatureReport() { if (this.busy-- > 0) throw new Error("busy"); const r = this.prefix ? new Uint8Array([0, ...this.reply]) : this.reply; return new DataView(r.buffer); }
}
test("the firmware file on the page is the released one", async () => {
  await checkFirmware(firmware);
  const bad = firmware.slice(); bad[1000] ^= 1; await assert.rejects(checkFirmware(bad), { code: "f_file" });
});
test("writes the firmware and restarts, with and without a report number", async () => {
  for (const prefix of [false, true]) {
    const d = new DemoBoot({ prefix }), b = new Bootloader(d, 0), seen = []; await b.write(firmware, (p) => seen.push(p)); await b.restart();
    assert.deepEqual(d.flash, firmware); assert.equal(seen.at(-1), 1); assert.ok(d.restarted);
  }
});
test("an interrupted write is finished first, then written again from the start", async () => {
  const d = new DemoBoot(); await new Bootloader(d, 0).ask(3, 0, 0, 0, 0); await new Bootloader(d, 0).ask(5, 0, 0, 0, 0, 0, 4, 0, 0);
  for (let i = 0; i < 200; i++) await d.sendFeatureReport(0, firmware.subarray(i * 64, i * 64 + 64));
  await new Bootloader(d, 0).write(firmware); assert.deepEqual(d.flash, firmware); assert.equal(d.writes, 2048);
});
test("another chip is refused before anything is written, a lost block is noticed", async () => {
  const other = new DemoBoot({ chip: 4 }); await assert.rejects(new Bootloader(other, 0).write(firmware), { code: "f_chip" }); assert.equal(other.writes, 0);
  await assert.rejects(new Bootloader(new DemoBoot({ lose: 40 }), 0).write(firmware), { code: "f_verify" });
});
test("a damaged or cut hex file is refused", () => {
  const lines = hexText.trim().split("\n"), refused = (l) => assert.throws(() => readHex(l.join("\n")), { code: "f_file" });
  refused(lines.slice(0, -1)); refused(lines.toSpliced(100, 1)); refused(lines.toSpliced(100, 0, lines[100]));
  refused(lines.with(50, lines[50].slice(0, -1) + (lines[50].endsWith("0") ? "1" : "0"))); refused([...lines, lines[0]]);
});
test("tells the keyboards apart and reads the version", async () => {
  const usb = { vendorId: 0x0c45, productId: 0x8006 }, qmk = { ...usb, collections: [{ usagePage: 0xff60, usage: 0x61, outputReports: [] }] };
  assert.equal(kind([]), "none"); assert.equal(kind([{ ...usb, collections: [{ usagePage: 0xff13, usage: 1 }] }]), "stock");
  assert.equal(kind([{ ...usb, collections: [] }, qmk]), "qmk"); assert.equal(kind([{ vendorId: 0x0c45, productId: 0x7040, collections: [] }]), "boot");
  const sent = [], board = { ask: async (b, n) => { sent.push([b, n]); return new Uint8Array([...b, 1, 1, 0]); } };
  assert.equal(await version(board), "1.1.0"); await enterBootloader(board); assert.deepEqual(sent.map(([b]) => b[4]), [0, 1]);
  assert.equal(await version({ ask: async () => { throw Object.assign(new Error(), { code: "err_unsupported" }); } }), null);
  await assert.rejects(version({ ask: async () => { throw Object.assign(new Error(), { code: "err_silent" }); } }));
});

test("over Bluetooth: the same reading and saving through the helper, only what changed is written", async () => {
  const { BluetoothDevice, HELPER } = await import("../docs/bluetooth.js"), demo = new DemoDevice(), seen = []; demo.opened = true;
  const answer = (status, text) => ({ ok: status === 200, status, text: async () => text });
  const d = new BluetoothDevice(async (url, o) => {
    assert.equal(url, HELPER); assert.match(o.body, /^[0-9a-f]{64}$/); const q = Uint8Array.from(o.body.match(/../g), (h) => parseInt(h, 16)); seen.push(q[0]);
    return new Promise((r) => { demo.addEventListener("inputreport", (e) => r(answer(200, Buffer.from(e.data.buffer).toString("hex").toUpperCase())), { once: true }); demo.sendReport(0, q); });
  }), k = new Board(d); await k.open();
  const have = await k.readAll(), want = copy(have); want.features.socd = 1; want.keys[5] = 4; seen.length = 0;
  assert.ok(same(await k.save(have, want), want)); assert.deepEqual(seen.filter((c) => [5, 7, 9, 15].includes(c)), [5, 7, 9]); assert.deepEqual(demo.commits, [0]);
  for (const [text, code] of [["none", "bt_none"], ["old", "bt_old"], ["silent", "bt_silent"], ["lost", "err_lost"]]) { d.fetcher = async () => answer(503, text); await assert.rejects(k.info(), { code }); assert.ok(TEXT.en[code]); }
  d.fetcher = async () => { throw new TypeError("Failed to fetch"); }; await assert.rejects(k.info(), { code: "bt_helper" });
});
test("a send that never ends is given up, so the page cannot hang", async () => {
  for (const [bluetooth, code] of [[true, "bt_timeout"], [false, "err_silent"]]) {
    const d = Object.assign(new EventTarget(), { bluetooth, opened: true, sendReport: () => new Promise(() => {}) }), k = new Board(d, { timeout: 20, tries: 2 });
    await k.open(); await assert.rejects(k.info(), { code }); assert.ok(TEXT.vi[code] && TEXT.en[code]);
  }
});

test("over the receiver: update, go on after a break, keep out of trouble", async () => {
  const { AirUpdate, crc32 } = await import("../docs/air.js"), { airKeyboard } = await import("./air-keyboard.js"); assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const go = async (k, o) => { const b = new Board(k, { timeout: 15, tries: 3 }); await b.open(); return new AirUpdate(b, { patience: 200, slow: 50, ...o }); };
  let end = 0xf7c0; while (!firmware[end - 1]) end--; const right = (k) => k.intact() && Buffer.from(k.flash.subarray(0, end)).equals(Buffer.from(firmware.subarray(0, end)));
  let n = 0; const k = airKeyboard(DemoDevice, { lose: () => ++n % 41 === 0 }), u = await go(k); assert.equal(await u.state(50), null); await u.start(); assert.deepEqual(await u.state(50), { intact: true }); await u.write(firmware); await u.restart(); assert.ok(right(k) && k.running());
  const c = airKeyboard(DemoDevice), v = await go(c); await v.start(); await assert.rejects(v.write(firmware, (p) => { if (p > .5) c.silent = true; }), { code: "err_silent" }); assert.ok(!c.intact());
  c.silent = false; const before = c.writes; assert.deepEqual(await v.state(50), { intact: false }); await v.start(); await v.write(firmware); assert.ok(right(c)); assert.ok(c.writes < before * 2.1);
  for (const [o, code] of [[{ battery: 1 }, "a_battery"], [{ battery: 2 }, "a_mode"], [{ version: [1, 2, 0] }, "a_old"]]) { const x = airKeyboard(DemoDevice, o); await assert.rejects((await go(x)).start(), { code }); assert.ok(x.running() && TEXT.vi[code] && TEXT.en[code]); }
  const bad = firmware.slice(); bad[0xf800] = 1; await assert.rejects(v.write(bad), { code: "f_file" });
});

test("the Bluetooth program: waited for, and started again when it has ended", async () => {
  const { BluetoothDevice, arrives, running, SCHEME } = await import("../docs/bluetooth.js"); let up = false, wakes = 0; const seen = [];
  const fetcher = async (url) => { seen.push(url); if (!up) throw new TypeError("Failed to fetch"); return { ok: true, status: 200, text: async () => "01000c" + "00".repeat(29) }; };
  assert.equal(await running(50, fetcher), false); assert.equal(await arrives(30, { pause: 5, fetcher }), false);
  setTimeout(() => { up = true; }, 20); assert.equal(await arrives(2000, { pause: 5, fetcher }), true); assert.match(seen.at(-1), /^http:\/\/127\.0\.0\.1:18087\/hello$/);
  up = false; const d = new BluetoothDevice(fetcher, async () => { wakes++; return up = true; }), k = new Board(d); await k.open(); assert.equal((await k.ask([1]))[2], 12); assert.equal(wakes, 1);
  up = false; d.wake = async () => false; await assert.rejects(k.ask([1]), { code: "bt_helper" });
  const cmd = await (await import("node:fs/promises")).readFile(new URL("../docs/m87-bluetooth.cmd", import.meta.url), "utf8"); assert.ok(cmd.includes("Start-Process '" + SCHEME + "'")); assert.ok(!cmd.includes("%1\"")); assert.ok(!/[^\r]\n/.test(cmd));
});
