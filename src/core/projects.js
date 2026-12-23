// Time per project (the file open in the program), clients and what each hour is worth.
// Everything stays in one file of its own (projetos.json) on this PC. It never goes to the account.
//
// file: { v: 1, on, asked, salt, rate, currency, issuer, progs: [program id],
//   clients:  [{ id, name, rate, apps: [{ id: program id, slot, color }] }]     rate null = the default one
//   projects: [{ id, name, ed, client, rate, total, idle, slot, color, fam, near, own }]
//   alias: { id: id } joined projects; skip: [{ id, name }] not to be recorded
//   days: { 'YYYY-MM-DD': { 'project|n': [active, idle] } } }                   n: position in progs
// A project is known by a mark made from folder and file name: the folder itself is never written down.
//
// No minute counts twice. A minute belongs to the project that was open. A whole program inside a client is worth only
// what was left of it: its time minus every project, of any client, and minus deleted or not recorded files ('-').
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const clock = require('./clock');
const { dayKey } = clock, NONE = '-', MONEY = { BRL: 2, USD: 2, EUR: 2, GBP: 2, JPY: 0 }, isMoney = (c) => Object.hasOwn(MONEY, c);
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), arr = (x) => (Array.isArray(x) ? x : []), str = (x, n = 80) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n) : '');
const secs = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0), rateOf = (x) => (typeof x === 'number' && x >= 0 && x <= 1e6 ? Math.round(x * 100) / 100 : null);
const EMPTY = () => ({ v: 1, on: false, asked: false, salt: crypto.randomBytes(12).toString('hex'), rate: 0, currency: '', issuer: '', progs: [], clients: [], projects: [], alias: {}, skip: [], days: {} });

// "80", "80,50", "1.200,00", "$1,200": a number, null when left empty, NaN when it is not a value.
function readMoney(text) {
  if (/\d\s*[a-z]\s*\d/i.test(String(text ?? ''))) return NaN; // "1e3" is a typo, not 13
  const t = String(text ?? '').replace(/[^\d.,-]/g, ''); if (!String(text ?? '').trim()) return null; if (!/\d/.test(t) || t.includes('-')) return NaN;
  const m = /^(.*?)[.,](\d{1,2})$/.exec(t) || /^(0*)[.,](\d+)$/.exec(t), n = m ? +(m[1].replace(/\D/g, '') + '.' + m[2]) : +t.replace(/\D/g, ''); return n <= 1e6 ? n : NaN;
}
// The value always comes from the whole minutes on the screen, so that hours times rate gives what is written.
const worth = (mins, rate, cur) => { const f = 10 ** (MONEY[cur] ?? 2); return Math.round((mins / 60) * rate * f + 1e-7) / f; };
const family = (name) => { let s = name.toLowerCase(), was; do { was = s; s = s.replace(/[\s_.-]*(\((\d+)\)|(v|ver|vers[aã]o|version|rev)[\s_.-]*\d+|c[oó]pia|copy|final|- c[oó]pia)$/i, '').replace(/[\s_.-]+$/, ''); } while (s && s !== was); return s || was; };

function clean(j) {
  const d = EMPTY(), ok = (id) => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id), color = (o, x) => { for (const k of ['slot', 'color']) if (Number.isInteger(x[k]) && x[k] >= 0 && x[k] < clock.COLORS) o[k] = x[k]; return o; };
  if (j.v !== 1) throw new Error('formato');
  d.on = j.on === true; d.asked = j.asked === true; if (typeof j.salt === 'string' && j.salt) d.salt = j.salt; d.rate = rateOf(j.rate) || 0; d.currency = isMoney(j.currency) ? j.currency : ''; d.issuer = str(j.issuer); d.progs = arr(j.progs).map(String);
  const taken = new Set();
  for (const c of arr(j.clients)) if (c && ok(c.id) && str(c.name)) d.clients.push({ id: c.id, name: str(c.name), rate: rateOf(c.rate), apps: arr(c.apps).filter((a) => a && typeof a.id === 'string' && !taken.has(a.id) && taken.add(a.id)).map((a) => color({ id: a.id }, a)) });
  for (const p of arr(j.projects)) if (p && ok(p.id) && str(p.name) && !d.projects.some((x) => x.id === p.id)) d.projects.push(color({ id: p.id, name: str(p.name), ed: str(p.ed, 2), client: d.clients.some((c) => c.id === p.client) ? p.client : '', rate: rateOf(p.rate), total: secs(p.total), idle: secs(p.idle), fam: str(p.fam, 16), near: ok(p.near) ? p.near : '', own: p.own === true }, p));
  const has = new Set(d.projects.map((p) => p.id)); for (const [a, b] of Object.entries(obj(j.alias))) if (ok(a) && has.has(b)) d.alias[a] = b;
  for (const s of arr(j.skip)) if (s && ok(s.id)) d.skip.push({ id: s.id, name: str(s.name) });
  for (const [k, cell] of Object.entries(obj(j.days))) if (/^\d{4}-\d\d-\d\d$/.test(k)) for (const [key, v] of Object.entries(obj(cell))) { const [id, n] = key.split('|'); if ((id === NONE || has.has(id)) && d.progs[+n] !== undefined && Array.isArray(v)) (d.days[k] ||= {})[key] = [secs(v[0]), secs(v[1])]; }
  return d;
}

function createProjects({ file }) {
  let d = null, dirty = false, gone = false;
  for (const f of [file, file + '.bak']) { try { d = clean(obj(JSON.parse(fs.readFileSync(f, 'utf8')))); break; } catch { /* tries the copy */ } }
  if (!d) { try { if (fs.existsSync(file)) fs.renameSync(file, `${file}.estragado-${Date.now()}`); } catch { /* starts again */ } d = EMPTY(); }
  const touch = () => { dirty = true; }, by = (list, id) => list.find((x) => x.id === id), project = (id) => by(d.projects, id), client = (id) => by(d.clients, id), mark = (...p) => crypto.createHash('sha256').update([d.salt, ...p].join('\n')).digest('hex').slice(0, 16);
  const idOf = (f, name = f.name) => mark(f.folder.toLowerCase(), `${name.toLowerCase()}.${f.ext}`);

  function save() {
    if (!dirty) return; fs.mkdirSync(path.dirname(file), { recursive: true });
    const t = file + '.tmp'; fs.writeFileSync(t, JSON.stringify(d));
    // After something is deleted, the copy must not keep it either.
    try { if (gone) fs.copyFileSync(t, file + '.bak'); else if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak'); } catch { /* the copy is optional */ }
    fs.renameSync(t, file); dirty = false; gone = false;
  }
  // Two files with the same name in different folders: the second one gets a number.
  function freeName(name, but = '') { const n = (x) => d.projects.some((p) => p.id !== but && p.name.toLowerCase() === x.toLowerCase()); let out = name; for (let i = 2; n(out); i++) out = `${name} (${i})`; return out; }
  // Is it one more version of a project that is already there? Only a question on the screen: nothing is joined by itself.
  function kin(f, ed, id, fam) {
    const real = (x) => { const r = d.alias[x] || x; return r !== id && project(r) ? r : ''; }, m = /^(.+?)[\s_-]+\d{1,3}$/.exec(f.name), old = d.projects.filter((p) => p.ed === ed && p.fam === fam);
    return (m && real(idOf(f, m[1]))) || (old.length ? old[old.length - 1].id : '');
  }
  // One more stretch with this file open in this program. now has to be the same as in clock.tick, so both use the same day.
  function count(f, { ed, prog, idle, secs: n, now }) {
    if (!d.on || !(n > 0)) return ''; let id = idOf(f); id = d.alias[id] || id; let p = project(id); const skip = !p && by(d.skip, id);
    if (!p && !skip) { const fam = mark(f.folder.toLowerCase(), ed, family(f.name)), near = kin(f, ed, id, fam); p = { id, name: freeName(str(f.name) || '?'), ed, client: near && f.folder ? project(near).client : '', rate: null, total: 0, idle: 0, fam, near, own: false }; d.projects.push(p); }
    let k = d.progs.indexOf(prog); if (k < 0) k = d.progs.push(prog) - 1;
    put(dayKey(now), skip ? NONE : id, k, idle ? 0 : n, idle ? n : 0); if (p) { p[idle ? 'idle' : 'total'] += n; } touch(); return p ? id : '';
  }
  function put(k, id, n, a, i) { const cell = (d.days[k] ||= {}), key = `${id}|${n}`, v = (cell[key] ||= [0, 0]); v[0] += a; v[1] += i; }
  // Moves the time of a project to another one, or to "no name".
  function move(from, to) { for (const [k, cell] of Object.entries(d.days)) for (const [key, v] of Object.entries(cell)) { const [id, n] = key.split('|'); if (id !== from) continue; delete cell[key]; put(k, to, +n, v[0], v[1]); } gone = true; touch(); }
  function drop(id) { move(id, NONE); d.projects = d.projects.filter((p) => p.id !== id); for (const p of d.projects) if (p.near === id) p.near = ''; for (const [a, b] of Object.entries(d.alias)) if (b === id) delete d.alias[a]; }
  function merge(from, into) {
    const a = project(from), b = project(into); if (!a || !b || a === b) return false; move(from, into); b.total += a.total; b.idle += a.idle;
    d.projects = d.projects.filter((p) => p !== a); d.alias[from] = into; for (const [x, y] of Object.entries(d.alias)) if (y === from) d.alias[x] = into; for (const p of d.projects) if (p.near === from) p.near = p.id === into ? '' : into; return true;
  }
  function skip(id) { const p = project(id); if (!p) return; const all = [id, ...Object.keys(d.alias).filter((a) => d.alias[a] === id)]; drop(id); for (const x of all) d.skip.push({ id: x, name: p.name }); }
  function unskip(name) { d.skip = d.skip.filter((x) => x.name !== name); gone = true; touch(); } // joined files come back together
  // Files that were open for less than a minute in all and are not from today.
  function sweep(now = new Date()) { const t = d.days[dayKey(now)] || {}, out = d.projects.filter((p) => p.total + p.idle < 60 && !p.own && !p.client && p.rate === null && !Object.keys(t).some((x) => x.startsWith(p.id))); for (const p of out) drop(p.id); return out.length; }
  function edit(id, { name, client: c, rate, near, color }) {
    const p = project(id); if (!p) return; if (name !== undefined && str(name) && str(name) !== p.name) { p.name = str(name); p.own = true; }
    if (c !== undefined) p.client = client(c) ? c : ''; if (rate !== undefined) p.rate = rateOf(rate); if (near !== undefined) p.near = ''; if (color !== undefined) { if (Number.isInteger(color) && color >= 0 && color < clock.COLORS) p.color = color; else delete p.color; } gone = true; touch();
  }
  function addClient(name) { const n = str(name); if (!n) return ''; const had = d.clients.find((c) => c.name.toLowerCase() === n.toLowerCase()); if (had) return had.id; const c = { id: crypto.randomBytes(8).toString('hex'), name: n, rate: null, apps: [] }; d.clients.push(c); touch(); return c.id; }
  function editClient(id, { name, rate }) { const c = client(id); if (!c) return; if (name !== undefined && str(name)) c.name = str(name); if (rate !== undefined) c.rate = rateOf(rate); gone = true; touch(); }
  function dropClient(id) { d.clients = d.clients.filter((c) => c.id !== id); for (const p of d.projects) if (p.client === id) p.client = ''; gone = true; touch(); }
  // A whole program sits in one client at a time.
  function setApp(prog, id, color) {
    const old = d.clients.flatMap((c) => c.apps).find((a) => a.id === prog), it = old || { id: prog }; if (color !== undefined) { if (color === null) delete it.color; else it.color = color; touch(); return; }
    for (const c of d.clients) c.apps = c.apps.filter((a) => a.id !== prog); if (client(id)) client(id).apps.push(it); touch();
  }
  function set({ rate, currency, issuer, on, asked }) { if (rate !== undefined) d.rate = rateOf(rate) || 0; if (currency !== undefined) d.currency = isMoney(currency) ? currency : ''; if (issuer !== undefined) d.issuer = str(issuer); if (on !== undefined) { d.on = !!on; d.asked = true; } if (asked !== undefined) d.asked = !!asked; touch(); }
  // Leaves only the switch: names, clients, values and the copies on disk go away.
  function wipe() { const on = d.on; d = EMPTY(); d.on = on; d.asked = true; dirty = true; gone = true; const dir = path.dirname(file), base = path.basename(file); try { for (const f of fs.readdirSync(dir)) if (f.startsWith(base + '.')) fs.unlinkSync(path.join(dir, f)); } catch { /* nothing there */ } save(); }

  const rateFor = (p, c) => p.rate ?? (c ? c.rate : null) ?? d.rate;
  // Every line there is: projects, and whole programs inside clients with what was left of them.
  // times: the program times of this PC (tikko.json). months: old program time that only exists merged by month.
  function items(times) {
    const out = new Map(d.projects.map((p) => [p.id, { id: p.id, ref: p, name: p.name, ed: p.ed, client: p.client, rate: rateFor(p, client(p.client)), days: {}, months: {} }])), used = {};
    for (const [k, cell] of Object.entries(d.days)) for (const [key, v] of Object.entries(cell)) {
      const [id, n] = key.split('|'), it = out.get(id), u = ((used[k] ||= {})[d.progs[n]] ||= [0, 0]); u[0] += v[0]; u[1] += v[1];
      if (it) { const x = (it.days[k] ||= [0, 0]); x[0] += v[0]; x[1] += v[1]; }
    }
    for (const c of d.clients) for (const a of c.apps) {
      const app = times.apps.find((x) => x.id === a.id); if (!app) continue; const it = { id: 'app:' + a.id, ref: a, prog: a.id, name: app.name, ed: '', client: c.id, rate: c.rate ?? d.rate, days: {}, months: {} }; out.set(it.id, it);
      for (const [boxes, into, n] of [[[times.days, times.idleDays], it.days, 10], [[times.months, times.idleMonths], it.months, 7]]) for (const f of [0, 1]) for (const [k, cell] of Object.entries(boxes[f])) {
        if (!cell[a.id]) continue; let left = cell[a.id]; if (n === 10) left -= ((used[k] || {})[a.id] || [0, 0])[f]; else for (const [day, u] of Object.entries(used)) if (day.startsWith(k)) left -= (u[a.id] || [0, 0])[f];
        if (left > 0) (into[k] ||= [0, 0])[f] = left;
      }
    }
    return out;
  }
  // The same shape as tikko.json, so the periods, bars and colors are the ones of the Summary.
  function summary(times, kind, at, now, cur) {
    const all = items(times), box = { apps: [], days: {}, idleDays: {}, months: {}, idleMonths: {}, idleSince: '' };
    for (const it of all.values()) {
      const a = { id: it.id, total: 0, slot: it.ref.slot, color: it.ref.color }; box.apps.push(a);
      for (const [from, x, y] of [[it.days, box.days, box.idleDays], [it.months, box.months, box.idleMonths]]) for (const [k, v] of Object.entries(from)) { a.total += v[0]; if (v[0]) (x[k] ||= {})[it.id] = v[0]; if (v[1]) (y[k] ||= {})[it.id] = v[1]; }
    }
    clock.paint(box); for (const a of box.apps) { const r = all.get(a.id).ref; if (r.slot !== a.slot) { r.slot = a.slot; touch(); } a.auto = true; } // two with the same color in one chart: the smaller takes a free one
    const r = clock.period(box, kind, at, now); let mins = 0, value = 0;
    for (const a of r.apps) { const it = all.get(a.id); a.name = it.name; a.client = it.client; a.ed = it.ed; a.app = !!it.prog; a.mins = Math.floor(a.active / 60); a.value = worth(a.mins, it.rate, cur); mins += a.mins; value += a.value; }
    const f = 10 ** (MONEY[cur] ?? 2); return { ...r, mins, value: Math.round(value * f) / f };
  }
  // What a client gets: only time in use, in whole minutes. Lines, days and total always add up to the same number.
  function report(times, { client: c = '', project: p = '', from = '', to = '9999-12-31' }, cur) {
    const own = client(c), one = project(p), list = [...items(times).values()].filter((it) => (own ? it.client === c : one && it.id === p)), days = {}, lines = [], colors = new Set(), free = () => { for (let i = 0; i < clock.COLORS; i++) if (!colors.has(i)) return i; return 'x'; };
    for (const it of list) {
      const inside = [...Object.entries(it.months).filter(([m]) => m + '-01' >= from && m + '-31' <= to), ...Object.entries(it.days).filter(([k]) => k >= from && k <= to)].filter(([, v]) => v[0] > 0).sort((a, b) => (a[0] < b[0] ? -1 : 1));
      const total = inside.reduce((s, [, v]) => s + v[0], 0), mins = Math.floor(total / 60); if (!mins) continue;
      lines.push({ id: it.id, name: it.name, mins, rate: it.rate, value: worth(mins, it.rate, cur), ref: it.ref });
      let sum = 0, told = 0; for (const [k, v] of inside) { sum += v[0]; const m = Math.floor(sum / 60) - told; told += m; if (m) (days[k] ||= {})[it.id] = m; } // the leftover seconds of a day go to the next one
    }
    lines.sort((a, b) => b.mins - a.mins || a.name.localeCompare(b.name)); for (const l of lines) { const want = clock.colorOf(l.ref); l.color = colors.has(want) ? free() : want; colors.add(l.color); delete l.ref; }
    const f = 10 ** (MONEY[cur] ?? 2), keys = Object.keys(days).sort();
    return { title: own ? own.name : one ? one.name : '', client: own ? '' : one && client(one.client) ? client(one.client).name : '', first: keys[0] || '', last: keys[keys.length - 1] || '', lines, days: keys.map((k) => ({ date: k, by: days[k], mins: Object.values(days[k]).reduce((s, n) => s + n, 0) })), mins: lines.reduce((s, l) => s + l.mins, 0), value: Math.round(lines.reduce((s, l) => s + l.value, 0) * f) / f, currency: cur };
  }
  return { get d() { return d; }, get on() { return d.on; }, save, count, merge, drop, skip, unskip, sweep, edit, addClient, editClient, dropClient, setApp, set, wipe, items, summary, report, rateFor, project, client, touch };
}
module.exports = { MONEY, isMoney, readMoney, worth, family, createProjects };
