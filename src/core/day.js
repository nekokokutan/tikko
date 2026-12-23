// The timeline of each day: what was in front at each moment, and when the PC was on.
// It stays on this PC, in one file per month (linha\2026-12.json). It never goes to the account.
//
// file: { v: 1, keys: [program id], days: { 'DD': { on: [[from, to]], seg: [[from, to, key, state]], sum: {...} } } }
//   state: 0 in use, 1 idle, 2 locked, 3 paused, 4 render (nobody at the PC and a program rendering; key: that program)
//   sum: only after the timeline was deleted: how long the PC was on, in use... without saying when; at: second of the day it goes up to
//   from and to: seconds since midnight, local clock; key: position in keys, -1 = no name kept; on: PC on, read from Windows
const fs = require('fs'), path = require('path');
const { dayKey } = require('./clock');
const DAY = 86400, USE = 0, IDLE = 1, LOCK = 2, PAUSE = 3, RENDER = 4, GLUE = 3; // GLUE: a hole of up to 3 s is still the same stretch
const secOf = (d) => d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
const SUM = ['on', 'use', 'idle', 'pause', 'closed', 'render', 'at'], PC = SUM.slice(0, -1);
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const span = (a) => Array.isArray(a) && Number.isInteger(a[0]) && Number.isInteger(a[1]) && a[0] >= 0 && a[1] <= DAY && a[0] < a[1];

// Joins stretches that touch or overlap.
function union(list) {
  const out = [];
  for (const [s, e] of [...list].sort((a, b) => a[0] - b[0])) { const last = out[out.length - 1]; if (last && s <= last[1] + GLUE) last[1] = Math.max(last[1], e); else out.push([s, e]); }
  return out;
}
const total = (list) => list.reduce((t, [s, e]) => t + e - s, 0);
// Cuts a stretch of time (ms) at each midnight: [day, from, to].
function cut(from, to) {
  const out = [];
  for (let t = from; t < to;) { const d = new Date(t), next = +new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), end = Math.min(to, next), s = secOf(d), e = end === next ? DAY : secOf(new Date(end)); if (e > s) out.push([dayKey(d), s, e]); t = end; }
  return out;
}

function createLine({ dir }) {
  const months = new Map(), dirty = new Set(), file = (m) => path.join(dir, m + '.json');
  function read(f) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j.v !== 1 || !Array.isArray(j.keys)) throw new Error('formato');
    const days = {};
    for (const [d, x] of Object.entries(obj(j.days))) if (/^\d\d$/.test(d)) days[d] = { on: (Array.isArray(obj(x).on) ? x.on : []).filter(span), seg: (Array.isArray(obj(x).seg) ? x.seg : []).filter((a) => span(a) && Number.isInteger(a[2]) && a[2] < j.keys.length && a[3] >= 0 && a[3] <= RENDER), ...(obj(x).sum ? { sum: Object.fromEntries(SUM.map((f) => [f, Number.isInteger(x.sum[f]) && x.sum[f] > 0 ? Math.min(x.sum[f], DAY) : 0])) } : {}) };
    return { v: 1, keys: j.keys.map(String), days };
  }
  function month(m) {
    if (months.has(m)) return months.get(m);
    let x = null; const f = file(m);
    for (const p of [f, f + '.bak']) try { x = read(p); break; } catch { /* tries the copy */ }
    if (!x) { try { if (fs.existsSync(f)) fs.renameSync(f, `${f}.estragado-${Date.now()}`); } catch { /* starts again */ } x = { v: 1, keys: [], days: {} }; }
    months.set(m, x); return x;
  }
  const cell = (k) => (month(k.slice(0, 7)).days[k.slice(8)] ||= { on: [], seg: [] });
  const has = (k) => k.slice(8) in month(k.slice(0, 7)).days;

  // One more stretch, in ms. id: '' = no name kept.
  function add(from, to, state, id = '') {
    for (const [k, s0, e] of cut(from, to)) {
      const m = month(k.slice(0, 7)), c = cell(k), last = c.seg[c.seg.length - 1]; let n = -1, s = s0;
      if (id && (state <= IDLE || state === RENDER)) { n = m.keys.indexOf(id); if (n < 0) n = m.keys.push(id) - 1; }
      if (last && s < last[1]) s = last[1]; // the clock went back: never counts the same minute twice
      if (e <= s) continue;
      if (last && last[2] === n && last[3] === state && s - last[1] <= GLUE) last[1] = e; else c.seg.push([s, e, n, state]);
      dirty.add(k.slice(0, 7));
    }
  }
  // Idle and locked time between two moments (ms) becomes another state, such as a render found a little later. Returns [[day, seconds]].
  function relabel(from, to, state, id = '') {
    const out = [];
    for (const [k, s, e] of cut(from, to)) {
      if (!has(k)) continue; const m = month(k.slice(0, 7)), c = cell(k), seg = []; let got = 0, n = -1;
      if (id) { n = m.keys.indexOf(id); if (n < 0) n = m.keys.push(id) - 1; }
      for (const g of c.seg) {
        if (g[1] <= s || g[0] >= e || (g[3] !== IDLE && g[3] !== LOCK)) { seg.push(g); continue; }
        const a = Math.max(g[0], s), b = Math.min(g[1], e); if (g[0] < a) seg.push([g[0], a, g[2], g[3]]); seg.push([a, b, n, state]); got += b - a; if (b < g[1]) seg.push([b, g[1], g[2], g[3]]);
      }
      if (!got) continue;
      c.seg = seg.reduce((o, g) => { const l = o[o.length - 1]; if (l && l[2] === g[2] && l[3] === g[3] && g[0] - l[1] <= GLUE) l[1] = Math.max(l[1], g[1]); else o.push(g); return o; }, []);
      out.push([k, got]); dirty.add(k.slice(0, 7));
    }
    return out;
  }
  // Windows' own history of when the PC was on. Only from the first day Tikko kept a timeline.
  function on(list, since) {
    for (const [from, to] of list) for (const [k, s, e] of cut(from, to)) { if (k < since) continue; const c = cell(k); if (c.sum) continue; const was = JSON.stringify(c.on); c.on = union([...c.on, [s, e]]); if (JSON.stringify(c.on) !== was) dirty.add(k.slice(0, 7)); }
  }
  // Last moment seen by Tikko between two times (ms), or 0. Used when the PC went off without saying so.
  function lastSeen(from, to) {
    let best = 0;
    for (const [k, s, e] of cut(from, to)) if (has(k)) for (const g of cell(k).seg) if (g[0] < e && g[1] > s) { const [y, m, d] = k.split('-').map(Number); best = Math.max(best, +new Date(y, m - 1, d, 0, 0, Math.min(g[1], e))); }
    return best;
  }
  // now: Date, only for the current day; openedAt: ms since when the PC is on without a break.
  function day(k, { now = null, openedAt = 0 } = {}) {
    const m = month(k.slice(0, 7)), c = has(k) ? cell(k) : { on: [], seg: [] }, seg = c.seg.map(([s, e, n, st]) => ({ s, e, st, id: n < 0 ? '' : m.keys[n] })), seen = union(c.seg);
    const extra = now && openedAt ? cut(openedAt, +now).filter((x) => x[0] === k).map((x) => [x[1], x[2]]) : [];
    // The very first day begins when Tikko began: the hours before that are not a gap in its records.
    const old = c.sum, at0 = old ? old.at : !seen.length ? (now && !born() ? secOf(now) : 0) : k === born() ? seen[0][0] : 0;
    const all = union([...c.on, ...seen, ...extra]).filter((x) => x[1] > at0).map(([s, e]) => [Math.max(s, at0), e]), sum = (f) => seg.reduce((t, g) => t + (f(g) ? g.e - g.s : 0), 0), pause = sum((g) => g.st === PAUSE);
    const pc = { on: total(all), use: sum((g) => g.st === USE), idle: sum((g) => g.st === IDLE || g.st === LOCK), pause, render: sum((g) => g.st === RENDER), closed: Math.max(0, total(all) - total(seen)), born: at0 > 0 && !old, first: all.length ? all[0][0] : at0 || -1, last: all.length ? all[all.length - 1][1] : -1 };
    if (old) { for (const f of PC) pc[f] += old[f]; pc.first = -1; }
    return { key: k, on: all, seg, pc };
  }
  function forget(id) { for (const m of list()) { const x = month(m), n = x.keys.indexOf(id); if (n < 0) continue; x.keys[n] = ''; for (const c of Object.values(x.days)) for (const g of c.seg) if (g[2] === n) g[2] = -1; dirty.add(m); } }
  const list = () => { const out = new Set(months.keys()); try { for (const f of fs.readdirSync(dir)) if (/^\d{4}-\d\d\.json$/.test(f)) out.add(f.slice(0, 7)); } catch { /* nothing yet */ } return [...out].sort(); };
  function save() {
    if (!dirty.size) return; fs.mkdirSync(dir, { recursive: true });
    for (const m of [...dirty]) { const f = file(m), t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(months.get(m))); try { if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak'); } catch { /* the copy is optional */ } fs.renameSync(t, f); dirty.delete(m); }
  }
  // Keeps the same months as the days in tikko.json.
  function prune(min) { for (const m of list()) if (m < min) drop(m); }
  function drop(m) { bornDay = ''; months.delete(m); dirty.delete(m); for (const f of [file(m), file(m) + '.bak', file(m) + '.tmp']) try { fs.unlinkSync(f); } catch { /* not there */ } }
  // Deletes the timeline: no hours and no names stay, only how long each day was.
  function wipe(now = new Date(), openedAt = 0) {
    const t = dayKey(now); for (const m of list()) { const x = month(m), days = {}; for (const d of Object.keys(x.days)) { const k = `${m}-${d}`, pc = day(k, k === t ? { now, openedAt } : {}).pc; days[d] = { on: [], seg: [], sum: { ...Object.fromEntries(PC.map((f) => [f, pc[f]])), at: k === t ? secOf(now) : DAY } }; } months.set(m, { v: 1, keys: [], days }); dirty.add(m); }
    bornDay = ''; save(); for (const m of list()) try { fs.unlinkSync(file(m) + '.bak'); } catch { /* not there */ }
 try { for (const f of fs.readdirSync(dir)) if (/\.estragado-\d+$/.test(f)) fs.unlinkSync(path.join(dir, f)); } catch { /* nothing there */ } }
  const first = () => { for (const m of list()) { const d = Object.keys(month(m).days).sort()[0]; if (d) return `${m}-${d}`; } return ''; };
  let bornDay = ''; // first day with something seen by Tikko
  function born() { if (!bornDay) for (const m of list()) { const d = Object.keys(month(m).days).sort().find((x) => month(m).days[x].seg.length || month(m).days[x].sum); if (d) { bornDay = `${m}-${d}`; break; } } return bornDay; }
  const any = () => list().some((m) => Object.values(month(m).days).some((c) => c.seg.length));
  return { any, add, relabel, on, day, lastSeen, forget, save, prune, wipe, first, has };
}

// ---------------------------------------------------------------- drawing
// What the PC was doing in each slice of the day: { off, closed, pause, idle, render, use, by: { id: secs }, rby: { id: secs } }.
function slices(d, from, to, size) {
  const n = Math.max(1, Math.ceil((to - from) / size)), out = Array.from({ length: n }, () => ({ on: 0, seen: 0, pause: 0, idle: 0, render: 0, use: 0, by: {}, rby: {} }));
  const put = (s, e, fn) => { for (let i = Math.max(0, Math.floor((s - from) / size)); i < n && from + i * size < e; i++) { const t = Math.min(e, from + (i + 1) * size) - Math.max(s, from + i * size); if (t > 0) fn(out[i], t); } };
  for (const [s, e] of d.on) put(s, e, (x, t) => { x.on += t; });
  for (const g of d.seg) put(g.s, g.e, (x, t) => { x.seen += t; if (g.st === PAUSE) x.pause += t; else if (g.st === RENDER) { x.render += t; x.rby[g.id] = (x.rby[g.id] || 0) + t; } else if (g.st !== USE) x.idle += t; else { x.use += t; x.by[g.id] = (x.by[g.id] || 0) + t; } });
  return out.map((x, i) => {
    const w = Math.min(size, to - from - i * size), v = [['off', w - x.on], ['closed', Math.max(0, x.on - x.seen)], ['pause', x.pause], ['idle', x.idle], ['render', x.render], ['app', x.use]].sort((a, b) => b[1] - a[1])[0], top = (by) => Object.entries(by).sort((a, b) => b[1] - a[1])[0][0];
    return { kind: v[0], id: v[0] === 'app' ? top(x.by) : v[0] === 'render' ? top(x.rby) : '', s: from + i * size, e: from + i * size + w };
  });
}
const alike = (a, b) => a && b && a.kind === b.kind && a.id === b.id;
const join = (list) => list.reduce((out, x) => { const last = out[out.length - 1]; if (alike(last, x)) last.e = x.e; else out.push({ ...x }); return out; }, []);
// Whole hours around the day, at least three.
function range(d, end = -1) {
  if (!d.on.length) return { from: 0, to: DAY }; const last = Math.max(end, d.on[d.on.length - 1][1]);
  let from = Math.floor(d.on[0][0] / 3600) * 3600, to = Math.min(DAY, Math.ceil(last / 3600) * 3600); while (to - from < 3 * 3600) { if (to < DAY) to += 3600; else from -= 3600; } return { from, to };
}
function strip(d, end) { const { from, to } = range(d, end), stop = end >= 0 ? Math.min(to, end) : to; return { from, to, cells: join(slices(d, from, Math.max(from + 1, stop), Math.max(60, Math.round((to - from) / 240)))).filter((x) => x.kind !== 'off') }; }
// The day told in a few lines: "9:00 to 11:05, After Effects". Slices of five minutes, each one belonging to what took most of it;
// a single slice between two equal ones does not break the line in two.
function blocks(d, end = -1, size = 300) {
  if (!d.on.length) return []; const from = d.on[0][0], z = Math.max(end, d.on[d.on.length - 1][1]);
  let list = join(slices(d, from, z, size));
  for (let i = 1; i < list.length - 1; i++) if (list[i].e - list[i].s <= size && alike(list[i - 1], list[i + 1])) { list[i - 1].e = list[i + 1].e; list.splice(i, 2); i = Math.max(0, i - 2); }
  // The real moment each line began, up to one slice before or after where the slice was cut.
  const start = (x) => {
    const mine = x.kind === 'app' ? (g) => g.st === USE && g.id === x.id : x.kind === 'render' ? (g) => g.st === RENDER && g.id === x.id : x.kind === 'idle' ? (g) => g.st === IDLE || g.st === LOCK : x.kind === 'pause' ? (g) => g.st === PAUSE : null;
    const at = mine ? (d.seg.find((g) => g.e > x.s && mine(g)) || { s: x.s }).s : (d.seg.filter((g) => g.s < x.s).pop() || { e: x.s }).e; return at < x.s - size || at >= x.s + size ? x.s : at;
  };
  for (let i = 1; i < list.length; i++) { const s = Math.min(Math.max(start(list[i]), list[i - 1].s + 1), list[i].e - 1); list[i].s = s; list[i - 1].e = s; }
  list[list.length - 1].e = z;
  return list.filter((x, i) => !(x.kind === 'off' && i === list.length - 1) && (x.e - x.s >= 60 || (x.kind === 'app' && x.id) || x.kind === 'render')).map((x) => ({ ...x, other: x.kind === 'app' ? d.seg.reduce((t, g) => t + (g.st === USE && g.id !== x.id ? Math.max(0, Math.min(g.e, x.e) - Math.max(g.s, x.s)) : 0), 0) : 0, secs: x.kind === 'app' ? d.seg.reduce((t, g) => t + (g.st === USE && g.id === x.id ? Math.max(0, Math.min(g.e, x.e) - Math.max(g.s, x.s)) : 0), 0) : x.e - x.s }));
}
module.exports = { USE, IDLE, LOCK, PAUSE, RENDER, createLine, union, cut, strip, blocks, secOf };
