const test = require('node:test'), assert = require('node:assert/strict');
const F = require('../src/core/focus');
const T0 = new Date(2026, 11, 22, 9, 0, 0).getTime(), M = 60e3, S = 1000;

test('clean: empty or broken file gives 50/10, off; a good one is kept', () => {
  assert.deepEqual(F.clean(undefined), { work: 50, rest: 10, chain: true, phase: '', from: 0, held: 0, wait: false, day: '', done: 0 });
  assert.deepEqual(F.clean({ work: 7, rest: 10, phase: 'work', from: -1, done: -2, day: 'ontem' }), F.clean(null));
  const ok = { work: 25, rest: 5, chain: false, phase: 'rest', from: 1000, held: 2000, wait: false, day: '2026-12-22', done: 3 };
  assert.deepEqual(F.clean(JSON.parse(JSON.stringify(ok))), ok);
});

test('50/10: 50 minutes of focus, then 10 of break, then focus again by itself', () => {
  const s = F.clean(); assert.equal(F.start(s, { work: 50, rest: 10 }, T0), true);
  assert.deepEqual(F.view(s, T0, '2026-12-22'), { phase: 'work', wait: false, held: false, left: 3000, total: 3000, work: 50, rest: 10, chain: true, done: 0 });
  assert.equal(F.view(s, T0 + 1, '').left, 3000, 'rounded up: still 50:00');
  assert.equal(F.view(s, T0 + S, '').left, 2999, '49:59');
  assert.equal(F.step(s, T0 + 50 * M - 1), null);
  assert.deepEqual(F.step(s, T0 + 50 * M), { ended: 'work', next: 'rest', wait: false });
  assert.equal(s.from, T0 + 50 * M, 'the break starts when the focus ended, not when it was seen');
  assert.equal(F.done(s, '2026-12-22'), 1);
  assert.equal(F.view(s, T0 + 50 * M + S, '2026-12-22').left, 599);
  assert.equal(F.step(s, T0 + 60 * M - 1), null);
  assert.deepEqual(F.step(s, T0 + 60 * M + 500), { ended: 'rest', next: 'work', wait: false });
  assert.equal(s.from, T0 + 60 * M); assert.equal(F.done(s, '2026-12-22'), 1, 'a break is not a block');
});

test('pause: the paused time is added to the end', () => {
  const s = F.clean(); F.start(s, { work: 50, rest: 10 }, T0);
  F.hold(s, T0 + 5 * M); assert.equal(F.view(s, T0 + 20 * M, '').left, 45 * 60, 'stays at 45:00 while paused');
  assert.equal(F.step(s, T0 + 999 * M), null, 'never ends while paused');
  F.resume(s, T0 + 20 * M); assert.equal(s.from, T0 + 15 * M); // ends at 15 + 50 = 65 min
  assert.equal(F.step(s, T0 + 65 * M - 1), null); assert.equal(F.step(s, T0 + 65 * M).ended, 'work');
});

test('PC asleep at the end of a block: counts it, and the break waits for the person', () => {
  const s = F.clean(); F.start(s, { work: 50, rest: 10 }, T0);
  assert.equal(F.view(s, T0 + 30 * M, '').left, 20 * 60, 'real clock: 30 minutes asleep are 30 minutes gone');
  assert.deepEqual(F.step(s, T0 + 55 * M), { ended: 'work', next: 'rest', wait: true });
  assert.equal(F.done(s, '2026-12-22'), 1);
  assert.equal(F.view(s, T0 + 90 * M, '').left, 600, 'waiting: shows the full break');
  assert.equal(F.step(s, T0 + 999 * M), null, 'waits as long as needed');
  F.go(s, T0 + 100 * M); assert.equal(F.view(s, T0 + 100 * M + S, '').left, 599);
  const s2 = F.clean(); F.start(s2, { work: 50, rest: 10 }, T0); assert.equal(F.step(s2, T0 + 50 * M + F.LATE).wait, false, 'not a minute late: still by itself');
});

test('without "start by itself", every phase waits', () => {
  const s = F.clean(); F.start(s, { work: 25, rest: 5, chain: false }, T0);
  assert.deepEqual(F.step(s, T0 + 25 * M + S), { ended: 'work', next: 'rest', wait: true });
  F.go(s, T0 + 27 * M); assert.deepEqual(F.step(s, T0 + 32 * M), { ended: 'rest', next: 'work', wait: true });
});

test('blocks count on the day they end; skip the break; end; bad times refused', () => {
  const s = F.clean({ day: '2026-12-22', done: 2 }), late = new Date(2026, 11, 22, 23, 30).getTime();
  F.start(s, { work: 50, rest: 10 }, late); F.step(s, late + 50 * M); // 00:20 on the 23rd
  assert.equal(F.done(s, '2026-12-22'), 0); assert.equal(F.done(s, '2026-12-23'), 1);
  F.skip(s, late + 52 * M); assert.deepEqual([s.phase, s.from], ['work', late + 52 * M]);
  F.stop(s); assert.equal(F.view(s, late, '').phase, ''); assert.equal(F.step(s, late + 999 * M), null);
  assert.equal(F.start(s, { work: 7, rest: 10 }, T0), false); assert.equal(F.start(s, { work: 50, rest: 0 }, T0), false); assert.equal(s.phase, '');
  assert.equal(F.start(s, { work: 30, rest: 5 }, T0), true); assert.equal(F.view(s, T0, '').left, 1800);
});
test('file: an old one opens with the focus off and the reminder off; a running focus comes back the same', () => {
  const fs = require('fs'), os = require('os'), path = require('path'), store = require('../src/core/store'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-foco-')), f = path.join(dir, 'tikko.json');
  fs.writeFileSync(f, JSON.stringify({ v: 2, config: { lang: 'pt', idleLimit: 60 }, apps: [{ id: 'c:\\a.exe', path: 'C:\\a.exe', name: 'A', total: 9 }], days: { '2026-12-22': { 'c:\\a.exe': 9 } } }));
  let d = store.load(f); assert.deepEqual(d.focus, F.clean()); assert.equal(d.config.restAfter, 0); assert.equal(d.apps[0].total, 9, 'time kept');
  F.start(d.focus, { work: 90, rest: 15, chain: false }, T0); F.hold(d.focus, T0 + 10 * M); d.config.restAfter = 60; store.save(f, d);
  d = store.load(f); assert.deepEqual(d.focus, { work: 90, rest: 15, chain: false, phase: 'work', from: T0, held: T0 + 10 * M, wait: false, day: '', done: 0 }); assert.equal(d.config.restAfter, 60);
  d.config.restAfter = 33; d.focus = { phase: 'sleep' }; store.save(f, d); d = store.load(f); assert.equal(d.config.restAfter, 0); assert.deepEqual(d.focus, F.clean());
  fs.rmSync(dir, { recursive: true, force: true });
});
