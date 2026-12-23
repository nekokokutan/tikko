// Time accounting, independent of Windows and the UI: takes what is in use and returns what changed.
// Each second of a listed program in the foreground is either active or idle (no input for longer than the limit).
//
// data: { v: 2, idleSince: 'YYYY-MM-DD' | '',
//   apps: [{ id, name, path, total, idle, auto, kind }]          all-time active and idle seconds; auto: found by itself, stays on this PC; kind: picked by the user
//   days, idleDays: { 'YYYY-MM-DD': { id: seconds } }            per day
//   months, idleMonths: { 'YYYY-MM': { id: seconds } }           older months, already merged
//   renderDays, renderMonths: same, seconds a program rendered with nobody at the PC. Never part of active or idle, and only on this PC
//   openDays, openMonths, open: how long each game stayed open, see open.js }
const BOXES = ['days', 'idleDays', 'months', 'idleMonths'], RENDER_BOXES = ['renderDays', 'renderMonths'], OPEN_BOXES = ['openDays', 'openMonths'], ALL_BOXES = [...BOXES, ...RENDER_BOXES, ...OPEN_BOXES];
const two = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const dateOf = (k) => { const [y, m = 1, d = 1] = k.split('-').map(Number); return new Date(y, m - 1, d); };

// ---------------------------------------------------------------- program identity
// The id is the path without the version in folder names, so a program stays the same after an update:
//   ...\Discord\phoenix-2.0.101989\Discord.exe  ->  ...\discord\phoenix-#\discord.exe
// Only full version numbers (three parts or more) count. Side-by-side programs stay separate:
//   names with a year or a short number ("After Effects 2025", "Python312", "Blender 4.1"),
//   folders named after the program ("blender-4.2.0\blender.exe"), and the year in a version (Unity 2022.3.10f1 -> 2022.#).
const VERSION = /(^|[^0-9.])(\d+)((?:\.\d+){2,}(?:[a-z]\d+)?)(?![\d.])/g;
const letters = (s) => s.replace(/[^\p{L}]/gu, '');
function idOf(p) {
  const parts = String(p || '').toLowerCase().split('\\'), exe = letters((parts[parts.length - 1] || '').replace(/\.exe$/, ''));
  return parts.map((s, i) => {
    if (i === parts.length - 1) return s;
    const store = i > 0 && parts[i - 1] === 'windowsapps'; // Store app: the folder always carries name and version
    if (!store && exe.length > 3 && letters(s).includes(exe)) return s;
    return s.replace(VERSION, (_, before, major) => before + (/^(19|20)\d\d$/.test(major) ? major + '.#' : '#'));
  }).join('\\');
}

// Rebuilds stored ids with the rule above. Items that become the same program are merged, keeping the last used path.
function remap(data) {
  const last = (id) => Object.keys(data.days).filter((k) => data.days[k][id]).sort().pop() || '';
  const file = (p) => p.split('\\').pop().replace(/\.exe$/i, '');
  const to = new Map(), out = [];
  for (const a of data.apps) {
    const id = idOf(a.path || a.id), had = out.find((x) => x.id === id), when = last(a.id);
    to.set(a.id, id);
    if (!had) { out.push(Object.assign(a, { id, path: a.path || a.id, when })); continue; }
    had.total = (had.total || 0) + (a.total || 0); had.idle = (had.idle || 0) + (a.idle || 0);
    if (had.name === file(had.path) && a.name) had.name = a.name; // a name set by the user wins over the file name
    if (when > had.when || (when === had.when && a.path && a.path.localeCompare(had.path, 'en', { numeric: true }) > 0)) { had.path = a.path; had.when = when; }
  }
  for (const a of out) delete a.when;
  data.apps = out;
  if ([...to].every(([a, b]) => a === b)) return;
  for (const [a, b] of to) if (a !== b && data.open && data.open[a]) { data.open[b] ||= data.open[a]; delete data.open[a]; }
  for (const box of ALL_BOXES) for (const [k, cell] of Object.entries(data[box] || {})) {
    const sum = {};
    for (const [id, s] of Object.entries(cell)) { const n = to.get(id) || id; sum[n] = (sum[n] || 0) + s; }
    data[box][k] = sum;
  }
}

// ---------------------------------------------------------------- counting
// Idle starts when the limit is reached; time before that was already counted as active.
// auto: false = programs found by themselves are not counted.
function tick(data, { path, idleSec, idleLimit, paused, locked, auto = true, now = new Date(), secs = 1 }) {
  if (paused) return { counted: null, why: 'paused' };
  const id = locked ? '' : idOf(path), a = id && data.apps.find((x) => x.id === id);
  if (!a || (a.auto && !auto)) return { counted: null, why: 'other' };
  const idle = idleLimit > 0 && idleSec >= idleLimit, box = idle ? data.idleDays : data.days, k = dayKey(now), cell = box[k] || (box[k] = {});
  if (idle) a.idle = (a.idle || 0) + secs; else a.total = (a.total || 0) + secs;
  cell[id] = (cell[id] || 0) + secs;
  const moved = a.path.toLowerCase() !== path.toLowerCase(); // updated into another folder: the icon now comes from there
  if (moved) a.path = path;
  return { counted: id, why: idle ? 'idle' : '', moved };
}

// ---------------------------------------------------------------- program colors in the chart
// slot: automatic color, assigned once and stored, so it never changes with the day or the order. color: the one the user picked.
const COLORS = 8, isColor = (n) => Number.isInteger(n) && n >= 0 && n < COLORS;
const colorOf = (a) => (isColor(a.color) ? a.color : isColor(a.slot) ? a.slot : 0);
function paint(data) {
  // Programs found by themselves only take one after half an hour of use, so passing ones do not use up the palette.
  for (const a of data.apps.filter((x) => !isColor(x.slot) && !(x.auto && (x.total || 0) < 1800)).sort((x, y) => (y.total || 0) - (x.total || 0))) {
    const used = Array(COLORS).fill(0); for (const x of data.apps) if (isColor(x.slot)) used[x.slot]++;
    a.slot = used.indexOf(Math.min(...used)); // the least used one, in palette order
  }
}
function recolor(data, id, n) { const a = data.apps.find((x) => x.id === id); if (!a) return; if (isColor(n)) a.color = n; else delete a.color; }
// What goes into "Others": the smallest programs when there are many, and any that would share an automatic color with a larger one. A color picked by the user is kept whenever it fits.
function fold(data, list) {
  const seen = new Set(), many = list.length > COLORS; let shown = 0;
  const taken = new Set(list.map((r) => data.apps.find((x) => x.id === r.id)).filter((a) => a && isColor(a.color)).map((a) => a.color));
  return [...list].sort((a, b) => b.active - a.active).reduce((out, r) => {
    const a = data.apps.find((x) => x.id === r.id), own = isColor(a.color); let color = colorOf(a);
    // Found by itself and its color is already in this chart: takes a free one instead of disappearing into Others.
    if (a.auto && !own && r.active > 0 && (seen.has(color) || !isColor(a.slot))) for (let i = 0; i < COLORS; i++) if (!seen.has(i) && !taken.has(i)) { color = i; break; }
    const other = r.active > 0 && ((many && shown >= COLORS - 1) || (!own && seen.has(color)));
    if (!other && r.active > 0) { seen.add(color); shown++; }
    return out.set(r.id, { color, other });
  }, new Map());
}

const cellSum = (data, cell) => (cell ? data.apps.reduce((s, a) => s + (cell[a.id] || 0), 0) : 0);
const today = (data, id, now = new Date()) => { const k = dayKey(now); return { active: (data.days[k] || {})[id] || 0, idle: (data.idleDays[k] || {})[id] || 0 }; };
const dayTotal = (data, k) => ({ active: cellSum(data, data.days[k]), idle: cellSum(data, data.idleDays[k]) });

// ---------------------------------------------------------------- period summary
const START = {
  day: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()),
  week: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()), // weeks run from Sunday to Saturday
  month: (d) => new Date(d.getFullYear(), d.getMonth(), 1),
  year: (d) => new Date(d.getFullYear(), 0, 1),
};
const step = (kind, d, n) => (kind === 'day' ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + n) : kind === 'week' ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * n) : kind === 'month' ? new Date(d.getFullYear(), d.getMonth() + n, 1) : new Date(d.getFullYear() + n, 0, 1));
const smallest = (...boxes) => boxes.flatMap((b) => Object.keys(b)).sort()[0] || '';

// at: any day in the period ('' = now). Out of range falls back to the nearest one.
// since: first day of the timeline, which may be older than the first program.
function period(data, kind, at = '', now = new Date(), since = '') {
  if (!Object.hasOwn(START, kind)) kind = 'week';
  const start = START[kind], cur = start(now), firstDay = [smallest(data.days, data.idleDays), since].filter(Boolean).sort()[0] || '', firstMonth = smallest(data.months, data.idleMonths);
  let min = cur;
  const first = kind === 'week' || kind === 'day' ? firstDay : [firstDay, firstMonth].filter(Boolean).sort()[0];
  if (first) min = start(dateOf(first));
  // A week starting inside merged months would be incomplete: start at the next one.
  if (kind === 'week' && first && firstMonth && dayKey(min).slice(0, 7) < first.slice(0, 7)) min = step('week', min, 1);
  if (min > cur) min = cur;
  let s = /^\d{4}-\d\d-\d\d$/.test(at) ? start(dateOf(at)) : cur;
  if (s > cur) s = cur; if (s < min) s = min;
  const end = step(kind, s, 1), today0 = dayKey(now), from = dayKey(s), to = dayKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1));

  const apps = new Map(data.apps.map((a) => [a.id, { id: a.id, active: 0, idle: 0 }])), bars = new Map();
  for (let d = s; d < end; d = kind === 'year' ? step('month', d, 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const k = kind === 'year' ? dayKey(d).slice(0, 7) : dayKey(d), n = today0.slice(0, k.length);
    bars.set(k, { date: k, active: 0, idle: 0, by: {}, future: k > n, now: k === n });
  }
  let old = false; // part of the period only exists merged by month
  const put = (cell, field, bar) => { for (const [id, sec] of Object.entries(cell)) { const a = apps.get(id); if (!a) continue; a[field] += sec; if (bar) { bar[field] += sec; if (field === 'active') bar.by[id] = (bar.by[id] || 0) + sec; } } };
  for (const [box, field] of [['days', 'active'], ['idleDays', 'idle']]) for (const [k, cell] of Object.entries(data[box])) if (k >= from && k <= to) put(cell, field, bars.get(kind === 'year' ? k.slice(0, 7) : k));
  if (kind === 'month' || kind === 'year') for (const [box, field] of [['months', 'active'], ['idleMonths', 'idle']]) for (const [k, cell] of Object.entries(data[box])) if (k >= from.slice(0, 7) && k <= to.slice(0, 7)) { old = true; put(cell, field, bars.get(k)); }

  const list = [...apps.values()].filter((a) => a.active + a.idle > 0).sort((a, b) => b.active + b.idle - a.active - a.idle), sum = (f) => list.reduce((t, a) => t + a[f], 0);
  const how = fold(data, list); for (const a of list) Object.assign(a, how.get(a.id));
  // Average over days (months, for a year) with time in use. Merged months only have a total, so no average.
  const spent = [...bars.values()].filter((b) => b.active > 0).length;
  return {
    kind, from, to, now: +s === +cur, prev: s > min ? dayKey(step(kind, s, -1)) : '', next: s < cur ? dayKey(step(kind, s, 1)) : '',
    bars: [...bars.values()], active: sum('active'), idle: sum('idle'), avg: kind === 'month' && old ? 0 : Math.round(sum('active') / Math.max(1, spent)), apps: list,
    noDays: kind === 'month' && old, idleFrom: data.idleSince && from < data.idleSince ? data.idleSince : '',
  };
}

// After about 13 months, the days of a whole month are merged into one number per program to keep the file small.
function prune(data, keep = 400, now = new Date()) {
  const c = new Date(now.getFullYear(), now.getMonth(), now.getDate() - keep), min = dayKey(new Date(c.getFullYear(), c.getMonth(), 1));
  for (const [from, into] of [['days', 'months'], ['idleDays', 'idleMonths'], ['renderDays', 'renderMonths'], ['openDays', 'openMonths']]) for (const k of Object.keys(data[from] || {})) {
    if (k >= min) continue;
    const m = k.slice(0, 7), cell = (data[into] ||= {})[m] || (data[into][m] = {});
    for (const [id, s] of Object.entries(data[from][k])) cell[id] = (cell[id] || 0) + s;
    delete data[from][k];
  }
}
function add(data, path, name, auto = false) {
  const id = idOf(path);
  if (!id || data.apps.some((a) => a.id === id)) return null;
  const a = { id, path, name: String(name || path.split(/[\\/]/).pop().replace(/\.exe$/i, '')).slice(0, 60), total: 0, idle: 0, ...(auto ? { auto: true } : {}) };
  data.apps.push(a); paint(data);
  return a;
}
// Programs found by themselves that were in front for less than a minute in all: not worth a line.
function sweep(data, now = new Date()) { const k = dayKey(now), t = data.days[k] || {}, i = data.idleDays[k] || {}, out = data.apps.filter((a) => a.auto && (a.total || 0) + (a.idle || 0) < 60 && !t[a.id] && !i[a.id] && !isColor(a.color) && !a.kind && !a.goal && !rendered(data, a.id)).map((a) => a.id); for (const id of out) remove(data, id); return out; }
const wipe = (data, id) => { if (data.open && data.open[id]) data.open[id].to = Date.now(); for (const box of ALL_BOXES) for (const cell of Object.values(data[box] || {})) delete cell[id]; };
function remove(data, id) { data.apps = data.apps.filter((a) => a.id !== id); wipe(data, id); }
function reset(data, id) { const a = data.apps.find((x) => x.id === id); if (a) a.total = a.idle = 0; wipe(data, id); }

// ---------------------------------------------------------------- render
// Seconds of render on a day (k), or whether a program has any render at all (no secs).
function rendered(data, id, secs, k = dayKey()) {
  if (secs === undefined) return RENDER_BOXES.some((b) => Object.values(data[b] || {}).some((c) => c[id]));
  const cell = ((data.renderDays ||= {})[k] ||= {}); cell[id] = (cell[id] || 0) + secs; return true;
}
// Idle seconds that turned out to be a render go back: [[day, id, seconds]].
function unidle(data, list) {
  for (const [k, id, secs] of list) { const c = data.idleDays[k], n = Math.min(secs, (c && c[id]) || 0), a = data.apps.find((x) => x.id === id); if (!n) continue; c[id] -= n; if (!c[id]) delete c[id]; if (a) a.idle = Math.max(0, (a.idle || 0) - n); }
}
// Render in a period from period(): r.render, render of each bar and r.renders [{ id, secs }], largest first.
function renders(data, r) {
  const year = r.kind === 'year', bars = new Map(r.bars.map((b) => [b.date, Object.assign(b, { render: 0 })])), by = {};
  const put = (k, cell) => { const b = bars.get(year ? k.slice(0, 7) : k); for (const [id, s] of Object.entries(cell)) { by[id] = (by[id] || 0) + s; if (b) b.render += s; } };
  for (const [k, c] of Object.entries(data.renderDays || {})) if (k >= r.from && k <= r.to) put(k, c);
  if (r.kind === 'month' || year) for (const [k, c] of Object.entries(data.renderMonths || {})) if (k >= r.from.slice(0, 7) && k <= r.to.slice(0, 7)) put(k, c);
  r.renders = Object.entries(by).map(([id, secs]) => ({ id, secs })).filter((x) => x.secs > 0).sort((a, b) => b.secs - a.secs); r.render = r.renders.reduce((t, x) => t + x.secs, 0);
  return r;
}

module.exports = { ALL_BOXES, RENDER_BOXES, rendered, unidle, renders, COLORS, colorOf, paint, recolor, fold, BOXES, dayKey, idOf, remap, tick, today, dayTotal, period, prune, add, remove, reset, sweep };
