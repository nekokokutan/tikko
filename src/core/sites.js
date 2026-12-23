// Time per site in Chrome and Edge. Off until the person turns it on.
// Keeps only the site name (exemplo.com) and the seconds, per day and per browser, in sites.json on this PC.
// Never the full address, the search, the page title, or anything from an incognito or InPrivate window.
const fs = require('fs'), path = require('path');
const BROWSER = /\\(chrome|msedge)\.exe$/i, EVERY = 3000, FRESH = 7000, STUCK = 10000, DAYS = 400, MAX = 300;
const isBrowser = (p) => BROWSER.test(String(p || ''));
const DAY = /^\d{4}-\d\d-\d\d$/;

// What the address bar shows, reduced to the site: 'www.exemplo.com/a?q=x' gives 'exemplo.com'. '' for searches, browser pages, files and addresses without a name.
function domainOf(text) {
  let s = String(text || '').trim();
  if (!s || /\s/.test(s) || s.length > 4096) return '';
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(s);
  if (scheme && !/^https?$/i.test(scheme[1]) && !/^[^/:]+:\d+(\/|$)/.test(s)) return ''; // chrome:, edge:, file:, about:, mailto:...
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
  let h; try { h = new URL(s).hostname.toLowerCase().replace(/\.$/, ''); } catch { return ''; }
  if (!/^[a-z0-9.-]+$/.test(h) || !h.includes('.') || /^[\d.]+$/.test(h)) return '';
  if (!/^(xn--[a-z0-9-]+|[a-z]{2,63})$/.test(h.split('.').pop())) return '';
  h = h.replace(/^www\d*\./, '');
  try { h = require('url').domainToUnicode(h) || h; } catch { /* keeps the ASCII form */ }
  return h.slice(0, 253);
}
const blank = () => ({ v: 1, on: false, asked: false, skip: [], days: {} });
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
function load(file) {
  for (const f of [file, file + '.bak']) {
    try {
      const j = obj(JSON.parse(fs.readFileSync(f, 'utf8'))), d = blank();
      d.on = j.on === true; d.asked = j.asked === true;
      d.skip = Array.isArray(j.skip) ? [...new Set(j.skip.filter((x) => typeof x === 'string' && domainOf(x) === x))].slice(0, 500) : [];
      for (const [k, apps] of Object.entries(obj(j.days))) {
        if (!DAY.test(k)) continue;
        for (const [id, list] of Object.entries(obj(apps))) for (const [s, n] of Object.entries(obj(list))) if (n > 0 && Number.isFinite(n) && domainOf(s) === s) ((d.days[k] ||= {})[id] ||= {})[s] = Math.round(n);
      }
      return d;
    } catch { /* the backup, or a fresh start */ }
  }
  return blank();
}
function write(file, d) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(d));
  try { if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak'); } catch { /* the backup is optional */ }
  fs.renameSync(tmp, file);
}
// [{ site, secs }] of a day, largest first: one browser, or all of them added up.
function listOf(day, id) {
  const m = {};
  for (const [a, list] of Object.entries(day || {})) if (!id || a === id) for (const [s, n] of Object.entries(list)) m[s] = (m[s] || 0) + n;
  return Object.entries(m).map(([site, secs]) => ({ site, secs })).sort((x, y) => y.secs - x.secs || x.site.localeCompare(y.site));
}

// read(hwnd) -> Promise<{ kind, site }>: kind normal | private | unsure | typing | error. Only 'normal' carries a site.
function createSites({ file, read, now = () => Date.now() }) {
  const d = load(file); let dirty = false, last = { hwnd: 0, site: '', at: 0 }, asked = null, turn = 0; // asked: when the reading still on its way was asked
  const skipped = (s) => d.skip.includes(s);
  function ask(hwnd) {
    asked = now(); const mine = ++turn;
    Promise.resolve().then(() => read(hwnd)).then((r) => { if (mine !== turn) return; asked = null; last = { hwnd, site: r && r.kind === 'normal' && r.site && !skipped(r.site) ? r.site : '', at: now() }; }, () => { if (mine === turn) asked = null; });
  }
  // Every second, from the clock: the browser in front, and whether that second counted as active for it.
  function beat({ hwnd, path: p, id, active, secs, day }) {
    if (!d.on || !hwnd || !id || !isBrowser(p)) { last = { hwnd: 0, site: '', at: 0 }; return; }
    const t = now();
    if (asked !== null && t - asked > STUCK) { asked = null; turn++; }
    if (asked === null && (hwnd !== last.hwnd || t - last.at >= EVERY)) ask(hwnd);
    if (active && secs > 0 && last.hwnd === hwnd && last.site && t - last.at <= FRESH) add(day, id, last.site, secs);
  }
  function add(day, id, site, secs) {
    const list = ((d.days[day] ||= {})[id] ||= {});
    if (!(site in list) && Object.keys(list).length >= MAX) return;
    list[site] = (list[site] || 0) + secs; dirty = true;
  }
  const forget = (site) => { for (const apps of Object.values(d.days)) for (const list of Object.values(apps)) delete list[site]; };
  return {
    beat, add, isBrowser,
    get on() { return d.on; },
    day: (key, id) => listOf(d.days[key], id),
    has: (key) => listOf(d.days[key]).length > 0,
    state: (key) => ({ on: d.on, asked: d.asked, skip: [...d.skip], any: Object.keys(d.days).length > 0, today: Object.fromEntries(Object.keys(d.days[key] || {}).map((id) => [id, listOf(d.days[key], id).slice(0, 50)])) }),
    set(on) { d.on = !!on; d.asked = true; if (!d.on) last = { hwnd: 0, site: '', at: 0 }; dirty = true; },
    answered() { d.asked = true; dirty = true; },
    // Not recorded from now on, and its time goes away.
    skip(site) { const s = domainOf(site); if (!s || s !== site) return false; if (!skipped(s)) d.skip.push(s); forget(s); if (last.site === s) last.site = ''; dirty = true; return true; },
    unskip(site) { d.skip = d.skip.filter((x) => x !== site); dirty = true; },
    wipe() { d.days = {}; last.site = ''; dirty = true; },
    prune(today) { const t = new Date(today + 'T12:00'); t.setDate(t.getDate() - DAYS); const k = t.toISOString().slice(0, 10); for (const x of Object.keys(d.days)) if (x < k) { delete d.days[x]; dirty = true; } },
    save(force) { if (!dirty && !force) return; write(file, d); dirty = false; },
    data: () => d,
  };
}

// Reader in a worker thread. Started on the first read, stopped with close(); a stuck one is replaced.
function workerRead(file = path.join(__dirname, 'sites-worker.js')) {
  let w = null, n = 0; const wait = new Map();
  const start = () => { const { Worker } = require('worker_threads'); w = new Worker(file); w.unref(); w.on('message', (m) => { const f = wait.get(m.id); if (f) { wait.delete(m.id); f(m); } }); w.on('error', () => stop()); w.on('exit', () => { w = null; for (const f of wait.values()) f({ kind: 'error', site: '' }); wait.clear(); }); };
  const stop = () => { if (w) { const x = w; w = null; x.terminate().catch(() => {}); } };
  function read(hwnd) {
    if (!w) start();
    for (const [id, f] of wait) if (n - id > 2) { wait.delete(id); f({ kind: 'error', site: '' }); stop(); start(); } // a call that never came back: new reader
    const id = ++n; return new Promise((res) => { wait.set(id, res); w.postMessage({ id, hwnd }); });
  }
  return { read, close: stop };
}
module.exports = { createSites, workerRead, domainOf, isBrowser, listOf, load, EVERY, FRESH };
