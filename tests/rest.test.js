const test = require('node:test'), assert = require('node:assert/strict');
const R = require('../src/core/rest');
const B = 1e12, M = 60e3, S = 1000;
// f(minute): one look, as main.js does every second. use(a, b): a look every 30 seconds; returns [minute, minutes in a row] of each notice.
const run = () => {
  const r = R.create(), f = (min, o = {}) => R.check(r, { now: B + min * M, idle: 0, locked: false, after: 45, busy: false, full: () => false, ...o });
  const use = (a, b, o) => { const out = []; for (let m = a; m <= b; m += 0.5) { const v = f(m, o); if (v) out.push([m, v / M]); } return out; };
  return { r, f, use };
};

test('off by default and only these values', () => {
  assert.deepEqual(R.AFTER, [0, 45, 60, 90, 120]); assert.equal(R.isAfter(30), false); assert.equal(require('../src/core/store').DEFAULTS().config.restAfter, 0);
});
test('45 minutes in a row: one notice, then another 45 later', () => {
  assert.deepEqual(run().use(0, 100), [[45, 45], [90, 45]]);
  assert.deepEqual(run().use(0, 61, { after: 60 }), [[60, 60]]);
});
test('5 minutes away starts over; 4 minutes does not', () => {
  let { r, f, use } = run(); use(0, 30); assert.equal(f(36, { idle: 360 }), 0); assert.equal(r.since, 0, 'away');
  assert.deepEqual(use(37, 90), [[82, 45]]);
  ({ r, f, use } = run()); use(0, 10); f(13.5, { idle: 210 }); f(14); assert.equal(r.since, B, 'kept'); assert.deepEqual(use(14.5, 50), [[45, 45]]);
});
test('locked screen and sleeping PC are breaks', () => {
  let { f, use } = run(); use(0, 20); assert.deepEqual(use(20.5, 26.5, { locked: true, idle: 9999 }), []); assert.deepEqual(use(27, 80), [[72, 45]]);
  ({ f, use } = run()); use(0, 30); assert.equal(f(120), 0, 'woke up 90 min later'); assert.deepEqual(use(120.5, 170), [[165, 45]]);
});
test('counts from when it is turned on, and from the end of a focus', () => {
  let { use } = run(); assert.deepEqual(use(0, 200, { after: 0 }), []); assert.deepEqual(use(200.5, 250), [[245, 45]]);
  ({ use } = run()); assert.deepEqual(use(0, 50, { busy: true }), []); assert.deepEqual(use(50.5, 100), [[95, 45]]);
});
test('fullscreen: waits, looks every 10 seconds, tells once when it ends', () => {
  const { f, use } = run(); let calls = 0, full = true; const fs = () => { calls++; return full; };
  use(0, 44.5); assert.equal(f(45, { full: fs }), 0); assert.equal(calls, 1);
  assert.equal(f(45 + 5 * S / M, { full: fs }), 0); assert.equal(calls, 1, 'not looked again yet');
  assert.equal(f(45 + 10 * S / M, { full: fs }), 0); assert.equal(calls, 2);
  full = false; assert.equal(f(45 + 20 * S / M, { full: fs }), 45 * M + 20 * S); assert.equal(f(45 + 21 * S / M, { full: fs }), 0); assert.equal(calls, 3);
});
test('due during fullscreen, then a break: nothing owed; locked a moment: told after', () => {
  let { r, f, use } = run(); use(0, 44.5); f(45, { full: () => true }); assert.equal(r.owed, true); assert.equal(f(55, { idle: 600 }), 0); assert.equal(r.owed, false); assert.equal(f(56), 0);
  ({ f, use } = run()); use(0, 44.5); f(45, { full: () => true }); assert.equal(f(45.5, { locked: true }), 0); assert.equal(f(46), 46 * M);
});
