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
