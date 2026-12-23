// Games: hours per game, play sessions read from the timeline, a daily limit per game and the cover that is already on this PC.
// No Windows and no UI here. Nothing is looked up online: the cover comes from Steam's own cache, read only.
const fs = require('fs'), path = require('path');
const { dayKey } = require('./clock'), { reached } = require('./notices'), { steamApp } = require('./kinds');
const GAP = 600, SOON = 10; // a break of up to 10 minutes is still the same session; the first notice comes 10 minutes before the limit
const dateOf = (k) => { const [y, m = 1, d = 1] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const at = (k, s) => { const d = dateOf(k); return +new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, s) / 1000; }; // seconds since 1970
const secOf = (t) => { const d = new Date(t * 1000); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); };

// days: [{ key, seg: [{ s, e, st, id }] }] in order. Idle time in front of the game counts; a break of up to GAP outside it does not end the session.
// Returns [{ id, day, from, to, secs }]: from and to in seconds of the day it began and ended.
function sessions(days, isGame) {
  const last = new Map(), out = [];
  for (const d of days) for (const g of d.seg) {
    if (!g.id || g.st > 1 || !isGame(g.id)) continue; const s = at(d.key, g.s), e = at(d.key, g.e), x = last.get(g.id);
    if (x && s - x.e <= GAP) { x.e = Math.max(x.e, e); x.secs += e - s; } else { const n = { id: g.id, s, e, secs: e - s }; last.set(g.id, n); out.push(n); }
  }
  return out.map((x) => ({ id: x.id, day: dayKey(new Date(x.s * 1000)), from: secOf(x.s), to: secOf(x.e), secs: x.secs }));
}
// The hour of the day with the most time in games, or -1.
function topHour(days, isGame) {
  const h = Array(24).fill(0);
  for (const d of days) for (const g of d.seg) if (g.id && g.st <= 1 && isGame(g.id)) for (let i = Math.floor(g.s / 3600); i * 3600 < g.e && i < 24; i++) h[i] += Math.min(g.e, (i + 1) * 3600) - Math.max(g.s, i * 3600);
  const best = Math.max(...h); return best > 0 ? h.indexOf(best) : -1;
}

// The games in a period. data: what is counted (days, idleDays, months, idleMonths, apps); r: clock.period(); ids: the games;
// get(k): the timeline of day k; since: first day of the timeline; today: key of today. Bars have the same shape as the Summary's.
function summary({ data, r, ids, get, since = '', today = dayKey() }) {
  const year = r.kind === 'year', bars = new Map(r.bars.map((b) => [b.date, { ...b, active: 0, idle: 0, by: {} }])), apps = new Map();
  const put = (cell, field, bar) => { for (const id of ids) { const s = (cell || {})[id]; if (!s) continue; const a = apps.get(id) || apps.set(id, { id, active: 0, idle: 0 }).get(id); a[field] += s; if (bar) { bar[field] += s; if (field === 'active') bar.by[id] = (bar.by[id] || 0) + s; } } };
  for (const [box, field] of [['days', 'active'], ['idleDays', 'idle']]) for (const [k, cell] of Object.entries(data[box] || {})) if (k >= r.from && k <= r.to) put(cell, field, bars.get(year ? k.slice(0, 7) : k));
  if (r.kind === 'month' || year) for (const [box, field] of [['months', 'active'], ['idleMonths', 'idle']]) for (const [k, cell] of Object.entries(data[box] || {})) if (k >= r.from.slice(0, 7) && k <= r.to.slice(0, 7)) put(cell, field, bars.get(k)); // a merged month has no days: only the list
  const all = (id) => { const a = data.apps.find((x) => x.id === id); return a ? (a.total || 0) + (a.idle || 0) : 0; };
  const list = [...apps.values()].filter((a) => a.active + a.idle > 0).map((a) => ({ ...a, all: Math.max(all(a.id), a.active + a.idle) })).sort((a, b) => b.active + b.idle - a.active - a.idle);
  // Sessions only exist from the first day of the timeline on.
  const days = [], set = new Set(ids), mine = (id) => set.has(id), end = r.to < today ? r.to : today;
  if (since) for (let d = dateOf(r.from > since ? r.from : since); dayKey(d) <= end; d.setDate(d.getDate() + 1)) days.push({ key: dayKey(d), seg: get(dayKey(d)).seg });
  const ses = sessions(days, mine), longest = ses.reduce((x, y) => (!x || y.secs > x.secs ? y : x), null);
  return { bars: [...bars.values()], apps: list, active: list.reduce((t, a) => t + a.active, 0), idle: list.reduce((t, a) => t + a.idle, 0),
    count: ses.length, longest, avg: ses.length ? Math.round(ses.reduce((t, x) => t + x.secs, 0) / ses.length) : 0, hour: topHour(days, mine), since: since && since > r.from ? since : '', noLine: !since || since > r.to };
}
// First day of the timeline that tells programs apart, or ''. get(k) as above; from: first day with a file.
function firstNamed(get, from, today = dayKey(), most = 400) {
  if (!from) return ''; for (let d = dateOf(from), n = 0; dayKey(d) <= today && n < most; d.setDate(d.getDate() + 1), n++) if (get(dayKey(d)).seg.some((g) => g.id)) return dayKey(d);
  return '';
}

// ---------------------------------------------------------------- daily limit
// The limit of each game works like a goal (notices.js): told once a day, 10 minutes before and when it is reached. It never closes the game.
// Its keys never mix with the goals'. When both are reached at once, only the limit is told.
function limitsDue(hit, apps, secsOf) {
  const list = []; for (const a of apps) if (a.limit) { const secs = secsOf(a.id); if (a.limit > SOON) list.push({ id: 'soon:' + a.id, app: a, goal: a.limit - SOON, secs, soon: true }); list.push({ id: 'limit:' + a.id, app: a, goal: a.limit, secs }); }
  const out = reached(hit, list); return out.filter((g) => !g.soon || !out.some((x) => !x.soon && x.app === g.app));
}

// ---------------------------------------------------------------- cover
// Steam keeps the art of each game of its library in appcache\librarycache: <number>\, <number>\<code>\ or <number>_<art> in older versions.
// roots: other Steam folders to look in, besides the one the game's library belongs to. Returns the file, or ''.
const ART = ['library_600x900.jpg', 'library_600x900_2x.jpg', 'library_capsule.jpg', 'header.jpg'];
function coverFile(p, roots = []) {
  const app = steamApp(p); if (!app || !/^\d+$/.test(app.id)) return '';
  const ok = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
  for (const root of [path.dirname(app.lib), ...roots]) {
    const dir = path.join(root, 'appcache', 'librarycache'), mine = path.join(dir, app.id); let sub = [];
    try { sub = fs.readdirSync(mine, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => path.join(mine, x.name)); } catch { /* not there */ }
    for (const art of ART) for (const f of [path.join(mine, art), ...sub.map((s) => path.join(s, art)), path.join(dir, `${app.id}_${art}`)]) if (ok(f)) return f;
  }
  return '';
}
module.exports = { GAP, SOON, sessions, topHour, summary, firstNamed, limitsDue, coverFile };
