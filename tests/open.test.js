// How long a game stays open: like Discord, from the start of the program, whatever is in front.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { createOpen, openToday, openAll, openIn } = require('../src/core/open'), clock = require('../src/core/clock'), store = require('../src/core/store'), kinds = require('../src/core/kinds');
const G = 'c:\\jogos\\silver palace\\silverpalaceclient-win64-shipping.exe', games = [{ id: G, exe: 'silverpalaceclient-win64-shipping.exe' }], T = (d, h, m = 0, s = 0) => +new Date(2026, 11, d, h, m, s);
const world = () => { const w = { born: 0, data: store.DEFAULTS() }; w.open = () => createOpen({ read: () => (w.born ? [{ id: G, exe: games[0].exe, use: [{ pid: 1, born: w.born }] }] : []) }); return w; };
const run = (o, w, from, to, more = {}) => { for (let t = from; t <= to; t += 1000) o.step(w.data, t, { games, on: null, ...more }); };
const near = (a, b, by = 6) => assert.ok(Math.abs(a - b) <= by, `${a} instead of ${b}`);

test('2h46 open are 2h46, whatever was in front', () => { const w = world(), o = w.open(); w.born = T(23, 1, 1); run(o, w, T(23, 1, 1), T(23, 3, 47)); near(openToday(w.data, G, new Date(T(23, 3, 47))), 166 * 60); });
test('Tikko opened after the game: goes back to when it started', () => { const w = world(), o = w.open(); w.born = T(23, 1, 1); run(o, w, T(23, 3), T(23, 3, 1)); near(openToday(w.data, G, new Date(T(23, 3, 1))), 120 * 60); assert.equal(o.step(w.data, T(23, 3, 1, 1), { games, on: null })[G], T(23, 1, 1)); });
test('past midnight: each day gets its part', () => { const w = world(), o = w.open(); w.born = T(22, 23, 20); run(o, w, T(22, 23, 50), T(23, 0, 45)); near(w.data.openDays['2026-12-22'][G], 40 * 60); near(w.data.openDays['2026-12-23'][G], 45 * 60); near(openAll(w.data, G), 85 * 60); });
test('Tikko restarted or updated in the middle: nothing lost, nothing twice', () => {
  const w = world(); w.born = T(23, 10); run(w.open(), w, T(23, 10), T(23, 10, 30)); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-')), f = path.join(dir, 'tikko.json'); w.data.apps.push({ id: G, path: G, name: 'Silver Palace', total: 60 }); store.save(f, w.data);
  w.data = store.load(f, new Date(T(23, 10, 40))); run(w.open(), w, T(23, 10, 40), T(23, 11)); near(openAll(w.data, G), 3600); fs.rmSync(dir, { recursive: true, force: true });
});
test('closed and opened again: the time closed does not count', () => { const w = world(), o = w.open(); w.born = T(23, 10); run(o, w, T(23, 10), T(23, 10, 30)); w.born = 0; run(o, w, T(23, 10, 30, 1), T(23, 11)); w.born = T(23, 11); run(o, w, T(23, 11), T(23, 11, 30)); near(openAll(w.data, G), 3600, 12); });
test('sleep does not count, a busy PC loses nothing', () => {
  const w = world(), o = w.open(); w.born = T(23, 10); run(o, w, T(23, 10), T(23, 10, 30)); o.step(w.data, T(23, 14), { games, on: null, asleep: true }); run(o, w, T(23, 14), T(23, 14, 30)); near(openAll(w.data, G), 3600);
  const v = world(), p = v.open(); v.born = T(23, 10); run(p, v, T(23, 10), T(23, 10, 10)); run(p, v, T(23, 10, 12), T(23, 10, 20)); near(openAll(v.data, G), 20 * 60); // two minutes stuck, awake
});
test('PC off before Tikko opened is left out', () => { const w = world(), o = w.open(); w.born = T(23, 1); run(o, w, T(23, 9), T(23, 9, 1), { on: [[T(23, 0), T(23, 2)], [T(23, 8), Infinity]] }); near(openAll(w.data, G), 121 * 60); });
test('until the PC times are read, waits and then counts it all', () => { const w = world(), o = w.open(); w.born = T(23, 1); run(o, w, T(23, 2), T(23, 2, 1), { on: undefined }); assert.equal(openAll(w.data, G), 0); run(o, w, T(23, 2, 1), T(23, 2, 2)); near(openAll(w.data, G), 62 * 60); });
test('paused does not count; removing or resetting starts again from zero', () => {
  const w = world(), o = w.open(); w.data.apps.push({ id: G, path: G, name: 'x', total: 0, idle: 0 }); w.born = T(23, 10); run(o, w, T(23, 10), T(23, 10, 10)); run(o, w, T(23, 10, 10, 1), T(23, 10, 20), { paused: true }); run(o, w, T(23, 10, 20, 1), T(23, 10, 30)); near(openAll(w.data, G), 1200, 12);
  clock.reset(w.data, G); assert.equal(openAll(w.data, G), 0); near(w.data.open[G].to / 1000, Date.now() / 1000);
});
test('week and month', () => { const w = world(); w.data.openDays = { '2026-12-22': { [G]: 3600.4 }, '2026-12-10': { [G]: 600 } }; w.data.openMonths = { '2026-12': { [G]: 60 } }; assert.deepEqual(openIn(w.data, { kind: 'week', from: '2026-12-20', to: '2026-12-26' }).open, { [G]: 3600 }); assert.deepEqual(openIn(w.data, { kind: 'month', from: '2026-12-01', to: '2026-12-31' }).open, { [G]: 4260 }); });
test('the name of the file becomes a name people know', () => { assert.equal(kinds.nameOf('D:\\Jogos\\X\\SilverPalaceClient-Win64-Shipping.exe', { kind: 'game' }), 'Silver Palace'); assert.equal(kinds.kindOf('D:\\Jogos\\X\\SilverPalaceClient-Win64-Shipping.exe', new Set()), 'game'); });
