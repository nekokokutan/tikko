// Habits over time: this week against the last one, days in a row on the daily goal, and the year on one screen.
// No Windows and no UI here. data: tikko.json (see clock.js); line: the timeline of this PC (see day.js).
const { dayKey, dayTotal } = require('./clock'), { USE } = require('./day'), { isGoal } = require('./notices');
const DAY = 86400;
const dateOf = (k) => { const [y, m = 1, d = 1] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sunday = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()); // weeks run from Sunday to Saturday, as in the Summary
const secOf = (d) => d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
const firstOf = (data, since = '') => [...Object.keys(data.days), ...Object.keys(data.idleDays), since].filter(Boolean).sort()[0] || '';

// ---------------------------------------------------------------- this week against the last one
// Seconds in use on day k up to second `upTo` of that day. all: everything is counted, so the timeline also tells the time in use.
// null: the hours of that day are not known (timeline off or deleted), so it cannot be cut.
function used(data, line, k, upTo = DAY, all = true) {
  const act = dayTotal(data, k).active; let d = null; try { d = line && line.has(k) ? line.day(k) : null; } catch { /* no timeline */ }
  const whole = Math.max(act, all && d ? d.pc.use : 0); if (upTo >= DAY || !whole) return whole;
  const seg = (d ? d.seg : []).filter((g) => g.st === USE), mine = seg.some((g) => g.id) && !all ? seg.filter((g) => g.id) : seg; // only the list: the stretches of its programs
  const sum = (to) => mine.reduce((t, g) => t + Math.max(0, Math.min(g.e, to) - g.s), 0), every = sum(DAY);
  return every ? Math.round((whole * sum(upTo)) / every) : null;
}
// at: any day of the week to look at ('' = this one). This week is compared up to the same moment of the week before:
// Tuesday at 3 PM against Tuesday at 3 PM. A week already over is compared whole.
// Returns null when there is nothing to compare: no records from the start of the week before (first week of use).
// { cur, prev, live, day: weekday of the last day compared (0 = Sunday), upTo: second of that day (86400 = the whole day) }
function compare(data, line, { now = new Date(), at = '', all = true, since = '' } = {}) {
  const here = sunday(now), s = /^\d{4}-\d\d-\d\d$/.test(at) ? sunday(dateOf(at)) : here, p = plus(s, -7), first = firstOf(data, since);
  if (s > here || !first || first > dayKey(p)) return null;
  const live = +s === +here; let n = live ? now.getDay() : 6, upTo = live ? secOf(now) : DAY;
  const week = (w, cut) => { let t = 0; for (let i = 0; i <= n; i++) { const v = used(data, line, dayKey(plus(w, i)), i === n ? cut : DAY, all); if (v === null) return null; t += v; } return t; };
  let prev = week(p, upTo);
  if (prev === null) { if (!n) return null; n--; upTo = DAY; prev = week(p, DAY); } // that day has no hours: whole days, up to yesterday
  const cur = week(s, DAY);
  if (prev === null || (!prev && !cur)) return null;
  return { cur, prev, live, day: n, upTo };
}

// ---------------------------------------------------------------- days in a row on the daily goal
// The goal can change: each change is kept, so a past day is judged by the goal it had. [day, minutes, 'all' | 'work']; day '' = since always.
const OF = ['all', 'work'];
const goalLog = (c) => (Array.isArray(c.goalLog) ? c.goalLog.filter((x) => Array.isArray(x) && (x[0] === '' || /^\d{4}-\d\d-\d\d$/.test(x[0])) && isGoal(x[1]) && OF.includes(x[2])).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) : []);
// Called after the goal changed today. was: { goal, goalOf } before the change.
function note(c, day, was) {
  const log = goalLog(c); if (!log.length) log.push(['', isGoal(was.goal) ? was.goal : 0, OF.includes(was.goalOf) ? was.goalOf : 'all']);
  if (log[log.length - 1][0] === day) log.pop(); log.push([day, c.goal, c.goalOf === 'work' ? 'work' : 'all']); c.goalLog = log.slice(-200);
}
// The goal of day k: the last change made up to that day. A time with the goal off is judged by the goal set after it,
// so turning a goal on also counts the days before. With no change kept, the one set now.
function goalOn(c, k) {
  const log = goalLog(c); let i = 0; log.forEach((x, j) => { if (x[0] <= k) i = j; });
  const g = log.slice(i).find((x) => x[1]); return g ? [g[1], g[2]] : [c.goal || 0, c.goalOf === 'work' ? 'work' : 'all'];
}
// work(id): the program is a work one. A day without the PC does not break the run, and neither does today while the goal is not reached yet.
// { past: days in a row up to yesterday, today: reached today, goal }
function streak(data, { now = new Date(), work = () => false } = {}) {
  const c = data.config, ids = new Set(data.apps.map((a) => a.id)), t = dayKey(now);
  const got = (k, of) => (of === 'work' ? Object.entries(data.days[k] || {}).reduce((s, [id, v]) => s + (ids.has(id) && work(id) ? v : 0), 0) : dayTotal(data, k).active);
  if (!c.goal) return { past: 0, today: false, goal: 0 };
  const first = Object.keys(data.days).sort()[0] || t; let past = 0;
  for (let d = plus(now, -1), k = dayKey(d); k >= first && past < 1000; d = plus(d, -1), k = dayKey(d)) {
    if (!(dayTotal(data, k).active > 0)) continue; // PC not used that day
    const [min, of] = goalOn(c, k); if (!min || got(k, of) < min * 60) break; past++;
  }
  return { past, today: got(t, c.goalOf) >= c.goal * 60, goal: c.goal };
}

// ---------------------------------------------------------------- the year on one screen
// Shown in December for this year, and in January for the one that ended. 0 = not now.
const retroYear = (now = new Date()) => (now.getMonth() === 11 ? now.getFullYear() : now.getMonth() === 0 ? now.getFullYear() - 1 : 0);
// kind(id): the category of a program. Old months only have one total each ('months'): they count in the year, the programs,
// the month and the categories, but never make up a day.
function year(data, y, kind = () => 'other') {
  const Y = String(y) + '-', ids = new Set(data.apps.map((a) => a.id)), apps = {}, months = {}, days = {}, old = [], add = (m, k, v) => { m[k] = (m[k] || 0) + v; };
  let idle = 0;
  for (const [box, merged] of [['days', false], ['months', true]]) for (const [k, cell] of Object.entries(data[box])) {
    if (!k.startsWith(Y)) continue; if (merged) old.push(k);
    for (const [id, v] of Object.entries(cell)) if (ids.has(id) && v > 0) { add(apps, id, v); add(months, k.slice(0, 7), v); if (!merged) add(days, k, v); }
  }
  for (const box of ['idleDays', 'idleMonths']) for (const [k, cell] of Object.entries(data[box])) if (k.startsWith(Y)) for (const [id, v] of Object.entries(cell)) if (ids.has(id) && v > 0) idle += v;
  const best = (m, f = () => true) => { const e = Object.entries(m).filter(([k]) => f(k)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]; return e ? { key: e[0], secs: e[1] } : null; };
  const kinds = {}; for (const [id, v] of Object.entries(apps)) add(kinds, kind(id) || 'other', v);
  return {
    year: +y, active: Object.values(apps).reduce((t, v) => t + v, 0), idle, app: best(apps, (id) => kind(id) !== 'game'), game: best(apps, (id) => kind(id) === 'game'),
    day: best(days), month: best(months), days: Object.keys(days).length, old: old.sort(),
    kinds: Object.entries(kinds).map(([k, secs]) => ({ k, secs })).sort((a, b) => b.secs - a.secs),
  };
}

module.exports = { used, compare, goalLog, note, goalOn, streak, retroYear, year };
