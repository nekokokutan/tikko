const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const H = require('../src/core/habits'), clock = require('../src/core/clock'), store = require('../src/core/store'), { createLine, USE } = require('../src/core/day');
const AE = 'c:\\ae\\afterfx.exe', GM = 'd:\\steamapps\\common\\jogo\\jogo.exe', CH = 'c:\\g\\chrome.exe', DC = 'c:\\d\\discord.exe', KIND = { [AE]: 'work', [GM]: 'game', [CH]: 'web', [DC]: 'chat' };
const at = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi), ms = (y, mo, d, h, mi = 0) => +at(y, mo, d, h, mi);
function setup(days = {}, extra = {}) {
  const data = store.DEFAULTS(); for (const p of [AE, GM, CH, DC]) clock.add(data, p, p);
  for (const [k, cell] of Object.entries(days)) data.days[k] = { ...cell }; Object.assign(data, extra); return data;
}
const tmp = () => { const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-h-')), 'linha'); return { line: createLine({ dir }), end: () => fs.rmSync(path.dirname(dir), { recursive: true, force: true }) }; };

test('this week up to Tuesday 3 PM against last week up to Tuesday 3 PM', () => {
  const { line, end } = tmp(), data = setup({ '2026-12-13': { [AE]: 3600 }, '2026-12-14': { [AE]: 7200 }, '2026-12-15': { [AE]: 10800 }, '2026-12-20': { [AE]: 1800 }, '2026-12-21': { [AE]: 5400 }, '2026-12-22': { [AE]: 3600 } });
  line.add(ms(2026, 12, 15, 10), ms(2026, 12, 15, 12), USE, AE); line.add(ms(2026, 12, 15, 16), ms(2026, 12, 15, 17), USE, AE); line.add(ms(2026, 12, 22, 9), ms(2026, 12, 22, 10), USE, AE);
  const now = at(2026, 12, 22, 15);
  // last week: Sunday 1h + Monday 2h + Tuesday 2h of 3h (the hour at 4 PM is after 3 PM) = 5h. This week: 30min + 1h30 + 1h = 3h.
  for (const all of [false, true]) assert.deepEqual(H.compare(data, line, { now, all }), { cur: 10800, prev: 18000, live: true, day: 2, upTo: 15 * 3600 });
  assert.equal(H.compare(data, line, { now, at: '2026-12-15' }), null, 'the week before that one has no records: nothing to show');
  data.days['2026-12-06'] = { [AE]: 600 };
  assert.deepEqual(H.compare(data, line, { now, at: '2026-12-16' }), { cur: 21600, prev: 600, live: false, day: 6, upTo: 86400 }, 'a week that is over is compared whole');
  assert.equal(H.compare(data, line, { now, at: '2026-12-29' }), null, 'future week'); end();
});
test('first week of use, or no week before: nothing to show', () => {
  const now = at(2026, 12, 22, 15);
  assert.equal(H.compare(setup({ '2026-12-21': { [AE]: 600 } }), null, { now }), null);
  assert.equal(H.compare(setup({ '2026-12-16': { [AE]: 600 }, '2026-12-21': { [AE]: 600 } }), null, { now }), null, 'started on Wednesday of last week: last Sunday and Monday were not counted');
  assert.equal(H.compare(setup(), null, { now }), null, 'nothing at all');
  assert.deepEqual(H.compare(setup({ '2026-12-21': { [AE]: 600 } }), null, { now, since: '2026-12-10' }), { cur: 600, prev: 0, live: true, day: 2, upTo: 54000 }, 'timeline from before: last week had no use');
});
test('the same day last week has no hours: whole days up to yesterday', () => {
  const data = setup({ '2026-12-13': { [AE]: 3600 }, '2026-12-14': { [AE]: 7200 }, '2026-12-15': { [AE]: 10800 }, '2026-12-20': { [AE]: 1800 }, '2026-12-21': { [AE]: 5400 }, '2026-12-22': { [AE]: 3600 } });
  assert.deepEqual(H.compare(data, null, { now: at(2026, 12, 22, 15) }), { cur: 7200, prev: 10800, live: true, day: 1, upTo: 86400 });
  assert.equal(H.compare(data, null, { now: at(2026, 12, 20, 10) }), null, 'Sunday: no whole day yet');
  assert.equal(H.used(data, null, '2026-12-15', 86400), 10800); assert.equal(H.used(data, null, '2026-12-15', 3600), null); assert.equal(H.used(data, null, '2026-12-16', 3600), 0, 'a day without use is 0 at any hour');
});
test('turn of the year: the week of New Year against the one before Christmas', () => {
  const { line, end } = tmp(), days = {}; for (let d = 20; d <= 24; d++) days[`2026-12-${d}`] = { [AE]: 3600 }; days['2026-12-25'] = { [AE]: 7200 };
  for (let d = 27; d <= 31; d++) days[`2026-12-${d}`] = { [CH]: 1800 }; days['2027-01-01'] = { [CH]: 1200 };
  line.add(ms(2026, 12, 25, 8), ms(2026, 12, 25, 9), USE, AE); line.add(ms(2026, 12, 25, 11), ms(2026, 12, 25, 12), USE, AE);
  // Friday 10 AM: 5 days of 1h + 1h of Friday before 10 AM = 6h; this week 5 x 30min + 20min = 2h50.
  assert.deepEqual(H.compare(setup(days), line, { now: at(2027, 1, 1, 10) }), { cur: 10200, prev: 21600, live: true, day: 5, upTo: 36000 }); end();
});
test('in list mode the cut follows the stretches of the programs on the list', () => {
  const { line, end } = tmp(), data = setup({ '2026-12-13': { [AE]: 1000 }, '2026-12-20': { [AE]: 1000 } });
  line.add(ms(2026, 12, 13, 8), ms(2026, 12, 13, 9), USE, ''); line.add(ms(2026, 12, 13, 20), ms(2026, 12, 13, 21), USE, AE); // a program not on the list in the morning
  assert.equal(H.used(data, line, '2026-12-13', 12 * 3600, false), 0); assert.equal(H.used(data, line, '2026-12-13', 12 * 3600, true), 3600, 'everything counted: the morning is use too');
  assert.equal(H.used(data, line, '2026-12-13', 86400, true), 7200); end();
});

test('days in a row on the goal: a day without the PC and today not reached yet do not break it', () => {
  const data = setup({ '2026-12-15': { [AE]: 9999 }, '2026-12-16': { [AE]: 3000 }, '2026-12-17': { [AE]: 7200 }, '2026-12-19': { [AE]: 4000 }, '2026-12-21': { [AE]: 3600 }, '2026-12-22': { [AE]: 1800 } });
  data.idleDays['2026-12-18'] = { [AE]: 5000 }; // only idle: the PC was not used
  const now = at(2026, 12, 22, 15); data.config.goal = 60;
  assert.deepEqual(H.streak(data, { now }), { past: 3, today: false, goal: 60 }, '21, 19 and 17; the 16th had 50min and ends it');
  data.days['2026-12-22'][AE] = 3600; assert.deepEqual(H.streak(data, { now }), { past: 3, today: true, goal: 60 });
  data.config.goal = 0; assert.deepEqual(H.streak(data, { now }), { past: 0, today: false, goal: 0 }, 'goal off: no run');
});
test('a change of goal only counts from the day it was made', () => {
  const data = setup({ '2026-12-16': { [AE]: 3000 }, '2026-12-17': { [AE]: 3600 }, '2026-12-19': { [AE]: 7200 }, '2026-12-21': { [AE]: 7200 }, '2026-12-22': { [AE]: 3600 } }), c = data.config, now = at(2026, 12, 22, 15);
  c.goal = 60; c.goal = 120; H.note(c, '2026-12-19', { goal: 60, goalOf: 'all' });
  assert.deepEqual(c.goalLog, [['', 60, 'all'], ['2026-12-19', 120, 'all']]);
  assert.deepEqual(H.goalOn(c, '2026-12-17'), [60, 'all']); assert.deepEqual(H.goalOn(c, '2026-12-19'), [120, 'all']);
  // 21 and 19 have 2h (goal 2h), 17 has 1h (its goal was still 1h), 16 has 50min. Today 1h of 2h.
  assert.deepEqual(H.streak(data, { now }), { past: 3, today: false, goal: 120 });
  delete c.goalLog; assert.equal(H.streak(data, { now }).past, 2, 'with no changes kept, the goal of today counts for every day');
  c.goalLog = [['', 60, 'all'], ['2026-12-18', 0, 'all'], ['2026-12-20', 120, 'all']]; data.days['2026-12-18'] = { [AE]: 9000 };
  assert.deepEqual([H.goalOn(c, '2026-12-19'), H.goalOn(c, '2026-12-17')], [[120, 'all'], [60, 'all']]); assert.equal(H.streak(data, { now }).past, 4, 'a time with the goal off is judged by the goal set after it: 21, 19, 18 and 17');
  c.goalLog = [['', 0, 'all'], ['2026-12-22', 60, 'all']]; assert.equal(H.streak(data, { now }).past, 4, 'a goal turned on today also counts the days before');
  c.goalLog = [['', 60, 'all'], ['2026-12-21', 30, 'all']]; H.note(c, '2026-12-21', { goal: 30, goalOf: 'all' });
  assert.deepEqual(c.goalLog, [['', 60, 'all'], ['2026-12-21', 120, 'all']], 'two changes on the same day: the last one stays');
  c.goalLog = [['x', 60, 'all'], 'bad', ['2026-12-01', 7, 'all'], ['2026-12-02', 60, 'nope']]; assert.deepEqual(H.goalLog(c), [], 'broken entries are ignored');
});
test('goal of work programs only, and a run across New Year', () => {
  const data = setup({ '2026-12-30': { [AE]: 3600, [GM]: 9000 }, '2026-12-31': { [AE]: 4000 }, '2027-01-01': { [AE]: 3700, [GM]: 100 }, '2027-01-02': { [GM]: 9000 } }), now = at(2027, 1, 2, 12);
  data.config.goal = 60; data.config.goalOf = 'work'; const work = (id) => KIND[id] === 'work';
  assert.deepEqual(H.streak(data, { now, work }), { past: 3, today: false, goal: 60 }, 'today only games: not reached yet');
  data.days['2026-12-30'][AE] = 3000; assert.equal(H.streak(data, { now, work }).past, 2, 'the 30th had 50min of work, the games do not count');
});

test('the year: old months only have totals, and never make up a day', () => {
  const data = setup({ '2025-11-03': { [AE]: 28800, [CH]: 7200 }, '2025-11-04': { [GM]: 21600 }, '2025-12-24': { [GM]: 32400 }, '2025-12-25': { [DC]: 3600 }, '2025-11-05': { 'c:\\gone.exe': 50000 }, '2026-01-01': { [AE]: 99999 }, '2024-12-31': { [AE]: 99999 } });
  data.months['2025-01'] = { [AE]: 360000, [GM]: 72000 }; data.months['2025-02'] = { [AE]: 180000 }; data.idleMonths['2025-01'] = { [AE]: 36000 }; data.idleDays['2025-11-03'] = { [AE]: 3600 };
  const r = H.year(data, 2025, (id) => KIND[id]);
  // 100h + 20h + 50h in old months; 8h + 2h, 6h, 9h and 1h in days = 196h. After Effects 158h, the game 35h.
  assert.deepEqual(r, { year: 2025, active: 705600, idle: 39600, app: { key: AE, secs: 568800 }, game: { key: GM, secs: 126000 }, day: { key: '2025-11-03', secs: 36000 }, month: { key: '2025-01', secs: 432000 }, days: 4, old: ['2025-01', '2025-02'],
    kinds: [{ k: 'work', secs: 568800 }, { k: 'game', secs: 126000 }, { k: 'web', secs: 7200 }, { k: 'chat', secs: 3600 }] });
  const e = H.year(setup(), 2025); assert.deepEqual([e.active, e.app, e.game, e.day, e.month, e.kinds], [0, null, null, null, null, []], 'empty year');
  assert.equal(H.year(data, 2025, () => 'game').app, null, 'only games: no program of the year');
});
test('the year shows up in December and in January, for the year of December', () => {
  assert.deepEqual([H.retroYear(at(2026, 12, 1)), H.retroYear(at(2027, 1, 31, 23)), H.retroYear(at(2027, 2, 1)), H.retroYear(at(2026, 6, 15))], [2026, 2026, 0, 0]);
});
test('the goal history survives saving, and an old file without it opens', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-h-')), f = path.join(dir, 'tikko.json'), data = setup(); data.config.goal = 90; H.note(data.config, '2026-12-22', { goal: 0, goalOf: 'all' }); store.save(f, data);
  assert.deepEqual(store.load(f).config.goalLog, [['', 0, 'all'], ['2026-12-22', 90, 'all']]);
  fs.writeFileSync(f, JSON.stringify({ v: 2, config: { goal: 60 }, apps: [], days: { '2026-12-21': {} } })); const old = store.load(f);
  assert.deepEqual([H.goalLog(old.config), H.goalOn(old.config, '2026-01-01'), H.streak(old, { now: at(2026, 12, 22) }).past], [[], [60, 'all'], 0]); fs.rmSync(dir, { recursive: true, force: true });
});
