const test = require('node:test'), assert = require('node:assert/strict');
const N = require('../src/core/notices');
test('goal: told once, again only on another day or with another value', () => {
  let h = N.fresh(null, '2026-12-22'); const g = (secs, goal = 60) => N.reached(h, [{ id: 'a', goal, secs }, { id: '', goal: 0, secs: 9e4 }]).length;
  assert.equal(g(3599), 0); assert.equal(g(3600), 1); assert.equal(g(3700), 0); assert.equal(g(7200, 120), 1); assert.equal(g(7300), 0);
  h = N.fresh(JSON.parse(JSON.stringify(h)), '2026-12-22'); assert.equal(g(8000), 0); h = N.fresh(h, '2026-12-23'); assert.equal(g(3600), 1);
});
test('away: tells the time since the last input, only if something was being counted', () => {
  const run = (steps) => { const f = N.away(); return steps.map((s) => f({ limit: 60, locked: false, counting: true, paused: false, ...s })); };
  assert.deepEqual(run([{ now: 0, idle: 0 }, { now: 60e3, idle: 60 }, { now: 900e3, idle: 900 }, { now: 901e3, idle: 0 }, { now: 902e3, idle: 0 }]), [0, 0, 0, 901, 0]);
  assert.deepEqual(run([{ now: 0, idle: 0 }, { now: 60e3, idle: 60 }, { now: 300e3, idle: 0 }]), [0, 0, 0], 'short');
  assert.deepEqual(run([{ now: 0, idle: 0, counting: false }, { now: 60e3, idle: 60 }, { now: 900e3, idle: 0 }]), [0, 0, 0], 'nothing was counting');
  assert.deepEqual(run([{ now: 0, idle: 0 }, { now: 5e3, idle: 2, locked: true, counting: false }, { now: 1803e3, idle: 0 }]), [0, 0, 1800], 'locked');
  assert.deepEqual(run([{ now: 0, idle: 0, limit: 0 }, { now: 900e3, idle: 900, limit: 0 }, { now: 901e3, idle: 0, limit: 0 }]), [0, 0, 0], 'no idle limit');
  assert.deepEqual(run([{ now: 0, idle: 0, paused: true }, { now: 900e3, idle: 900, paused: true }, { now: 901e3, idle: 0, paused: true }]), [0, 0, 0], 'paused');
});
