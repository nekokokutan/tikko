const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { createLine, strip, blocks, union, USE, IDLE, LOCK, PAUSE } = require('../src/core/day'), power = require('../src/core/power');
const T = (h, m = 0, s = 0, d = 21) => +new Date(2026, 11, d, h, m, s), K = '2026-12-21', AE = 'c:\\ae\\afterfx.exe', CH = 'c:\\g\\chrome.exe';
const fresh = () => { const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-')), 'linha'); return { dir, l: createLine({ dir }), end: () => fs.rmSync(path.dirname(dir), { recursive: true, force: true }) }; };

test('second by second becomes one stretch; a new program or state opens another', () => {
  const { l, end } = fresh(); for (let i = 0; i < 100; i++) l.add(T(9) + i * 1000, T(9) + (i + 1) * 1000, USE, AE);
  l.add(T(9, 1, 40), T(9, 2), IDLE, AE); l.add(T(9, 2), T(9, 3), USE, CH); const d = l.day(K);
  assert.deepEqual(d.seg.map((g) => [g.s - 32400, g.e - 32400, g.id, g.st]), [[0, 100, AE, 0], [100, 120, AE, 1], [120, 180, CH, 0]]);
  assert.deepEqual([d.pc.on, d.pc.use, d.pc.idle, d.pc.closed], [180, 160, 20, 0]); end();
});
test('midnight splits, locked and paused keep no name, and the file comes back the same', () => {
  const { l, dir, end } = fresh(); l.add(T(23, 59, 0, 20), T(0, 1, 0, 21), USE, AE); l.add(T(0, 1), T(0, 2), LOCK, AE); l.add(T(0, 2), T(0, 3), PAUSE, AE); l.save();
  assert.equal(l.day('2026-12-20').pc.use, 60); assert.equal(l.day('2026-12-20').seg[0].e, 86400); const d = l.day(K); assert.deepEqual(d.seg.map((g) => [g.id, g.st]), [[AE, 0], ['', 2], ['', 3]]); assert.deepEqual([d.pc.use, d.pc.idle, d.pc.pause], [60, 60, 60]);
  const again = createLine({ dir }); assert.deepEqual(again.day(K), d); assert.equal(again.first(), '2026-12-20');
  l.add(T(5), T(6), USE, CH); l.save(); fs.writeFileSync(path.join(dir, '2026-12.json'), '{broken'); assert.deepEqual(createLine({ dir }).day(K), d, 'uses the copy'); end();
});
test('clock moved back: no minute counts twice', () => { const { l, end } = fresh(); l.add(T(10), T(11), USE, AE); l.add(T(10, 30), T(11, 10), USE, CH); assert.equal(l.day(K).pc.use, 4200); assert.deepEqual(union([[50, 90], [1, 3], [80, 120]]), [[1, 3], [50, 120]]); end(); });
test('forget removes the name and keeps the time; wipe leaves no names or hours, only how long', () => {
  const { l, dir, end } = fresh(); l.add(T(9), T(10), USE, AE); l.save(); l.save(); l.forget(AE); l.save(); assert.equal(fs.readFileSync(path.join(dir, '2026-12.json'), 'utf8').includes('afterfx'), false); assert.equal(l.day(K).pc.use, 3600);
  l.add(T(10), T(11), USE, CH); l.save(); l.wipe(new Date(T(11, 30))); const left = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join(); assert.equal(/chrome|afterfx|32400|36000/i.test(left), false, left); assert.equal(l.any(), false);
  assert.deepEqual([l.day(K).pc.use, l.day(K).pc.on, l.day(K).pc.first, l.day(K).seg.length], [7200, 7200, -1, 0]); l.add(T(12), T(13), USE, AE); l.on([[T(9), T(13)]], '2026-01-01'); assert.deepEqual([l.day(K).pc.use, l.day(K).pc.on, l.day(K).pc.born], [10800, 10800, false], 'goes on from there'); l.save(); assert.equal(require('../src/core/day').createLine({ dir }).day(K).pc.use, 10800, 'and survives reopening'); end();
});
test('PC on from Windows: closed Tikko is told apart from an idle PC', () => {
  const { l, end } = fresh(); l.add(T(10, 0, 0, 18), T(11, 0, 0, 18), USE, AE); { const b = l.day('2026-12-18').pc; assert.deepEqual([b.born, b.first, b.closed], [true, 10 * 3600, 0], 'the first day begins with Tikko'); } l.add(T(10), T(11), USE, AE); l.on([[T(8), T(12)], [T(8, 0, 0, 19), T(9, 0, 0, 19)]], '2026-12-20'); const d = l.day(K);
  assert.deepEqual([d.pc.on, d.pc.use, d.pc.idle, d.pc.closed, d.pc.first, d.pc.last], [4 * 3600, 3600, 0, 3 * 3600, 8 * 3600, 12 * 3600]); assert.equal(l.has('2026-12-19'), false, 'nothing from before Tikko');
  assert.equal(l.day(K, { now: new Date(T(13)), openedAt: T(12, 30) }).pc.on, 4.5 * 3600); end();
});
const EV = (name, id, t) => `<Event xmlns='x'><System><Provider Name='${name}' Guid='{0}'/><EventID Qualifiers='1'>${id}</EventID><TimeCreated SystemTime='${new Date(t).toISOString()}'/></System></Event>`, G = 'Microsoft-Windows-Kernel-General', P = 'Microsoft-Windows-Kernel-Power';
test('Windows history: start, shutdown, sleep, wake and a power cut', () => {
  const e = power.parse([EV('EventLog', 6005, T(8, 0, 10)), EV(G, 12, T(8)), EV('EventLog', 6006, T(10)), EV(G, 13, T(10, 0, 5)), EV(G, 12, T(11)), EV(P, 42, T(12)), EV(P, 107, T(13)), EV('Microsoft-Windows-Power-Troubleshooter', 1, T(13, 0, 2)), EV(G, 12, T(15)), EV('Outro', 12, T(9))].join(''));
  const r = power.spans(e, T(16), (a, b) => (a === T(13) && b === T(15) ? T(14) : 0));
  assert.deepEqual(r, { spans: [[T(8), T(10)], [T(11), T(12)], [T(13), T(14)]], openedAt: T(15) }); assert.deepEqual(power.spans([], T(9)), { spans: [], openedAt: 0 });
});
test('the day in a few lines: short detours do not cut a line, pauses and gaps show', () => {
  const { l, end } = fresh(); let t = T(9, 2); const go = (min, st, id) => { l.add(t, t + min * 60e3, st, id); t += min * 60e3; };
  go(60, USE, AE); go(3, USE, CH); go(55, USE, AE); go(30, USE, CH); go(25, IDLE, CH); t += 40 * 60e3; go(20, USE, CH);
  const b = blocks(l.day(K)), h = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
  assert.deepEqual(b.map((x) => `${h(x.s)}-${h(x.e)} ${x.kind} ${x.id}`), [`9:02-11:00 app ${AE}`, `11:00-11:30 app ${CH}`, '11:30-11:55 idle ', '11:55-12:35 off ', `12:35-12:55 app ${CH}`]); assert.equal(b[0].secs, 115 * 60);
  const s = strip(l.day(K)); assert.deepEqual([s.from, s.to], [9 * 3600, 13 * 3600]); assert.ok(s.cells.every((c) => c.kind !== 'off' && c.e > c.s)); assert.equal(s.cells[0].id, AE); end();
});
test('empty and tiny days do not break the drawing', () => { const { l, end } = fresh(); assert.deepEqual(blocks(l.day(K)), []); assert.deepEqual(strip(l.day(K)).cells, []); l.add(T(23, 59, 58), T(23, 59, 59), USE, AE); const b = blocks(l.day(K)); assert.equal(b.length, 1); assert.ok(b[0].e > b[0].s); assert.equal(strip(l.day(K)).to, 86400); end(); });
