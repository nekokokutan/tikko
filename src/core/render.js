// Render: nobody at the PC while a video or 3D program works hard, in front or behind.
// Light: only while the person is away, every few seconds, it asks Windows how much processor time each of these
// programs (and what they opened) used since the last look, and how much they wrote to disk. Query only: no administrator, no memory reads.
const { dayKey, idOf } = require('./clock');

// File name of the program -> name shown. The test copy swaps this list.
const NAMES = { 'afterfx.exe': 'After Effects', 'aerender.exe': 'After Effects', 'adobe premiere pro.exe': 'Premiere Pro', 'adobe media encoder.exe': 'Media Encoder', 'blender.exe': 'Blender',
  'resolve.exe': 'DaVinci Resolve', 'handbrake.exe': 'HandBrake', 'handbrakecli.exe': 'HandBrake', 'handbrake.worker.exe': 'HandBrake', 'ffmpeg.exe': 'FFmpeg' };
// Programs that only render: working hard is enough. The others must also write to disk, since a preview playing in a loop writes nothing.
const BATCH = ['aerender.exe', 'adobe media encoder.exe', 'handbrakecli.exe', 'handbrake.worker.exe', 'ffmpeg.exe'];
const exeOf = (p) => String(p || '').split(/[\\/]/).pop().toLowerCase();

// list: [{ pid, ppid, exe }]. Each listed program not opened by another listed one, with everything it opened: [{ exe, pids }], the program first.
function groups(list, names = NAMES) {
  const by = new Map(list.map((p) => [p.pid, p])), kids = new Map(), listed = (p) => Object.hasOwn(names, exeOf(p.exe)), out = [];
  for (const p of list) if (p.ppid !== p.pid) { if (!kids.has(p.ppid)) kids.set(p.ppid, []); kids.get(p.ppid).push(p.pid); }
  for (const p of list) {
    if (!listed(p)) continue; let inside = false;
    for (let q = by.get(p.ppid), n = 0; q && n < 64 && q !== p; q = q.ppid !== q.pid ? by.get(q.ppid) : null, n++) if (listed(q)) { inside = true; break; }
    if (inside) continue;
    const pids = [p.pid]; for (let i = 0; i < pids.length && pids.length < 300; i++) for (const c of kids.get(pids[i]) || []) if (!pids.includes(c)) pids.push(c);
    out.push({ exe: exeOf(p.exe), pids });
  }
  return out;
}

// Decides, sample after sample, which program is rendering. read(names) gives [{ id, exe, use: [{ pid, born, cpu, write }] }], the program first;
// born and cpu in ms, write in bytes since the process began. Times are ms, as Date.now().
// on: processor cores in use to count as working hard; off: below this a render is ending; enter/leave: samples in a row, so it does not flicker;
// wrote: bytes on disk that confirm a program that is not BATCH; keep: how far back a render found late can go.
function createWatch({ read = look, names = NAMES, batch = BATCH, every = 5000, on = 0.5, off = 0.2, enter = 3, leave = 3, wrote = 256 * 1024, keep = 15 * 60000 } = {}) {
  let was = new Map(), at = null, cur = null; const st = new Map(), one = new Set(batch.map(exeOf));
  const reset = () => { was = new Map(); at = null; cur = null; st.clear(); };
  function step(away, now) {
    if (!away) { if (at !== null) reset(); return null; }
    if (at !== null && now - at < every) return cur;
    let gs = []; try { gs = read(names) || []; } catch { /* nothing this time */ }
    const prev = at, dt = prev !== null ? (now - prev) / 1000 : 0, seen = new Map(), live = new Set();
    for (const g of gs) {
      const root = g.use && g.use[0]; if (!root) continue; let cpu = 0, w = 0;
      for (const u of g.use) {
        if (u.born < root.born) continue; // the number of a process that ended, now used by another one
        const k = `${u.pid}:${u.born}`, p = was.get(k) || (prev !== null && u.born >= prev ? { cpu: 0, write: 0 } : null); seen.set(k, u);
        if (p) { cpu += Math.max(0, u.cpu - p.cpu); w += Math.max(0, u.write - p.write); }
      }
      if (!dt) continue; live.add(g.id);
      const s = st.get(g.id) || { n: 0, since: 0, calm: 0, on: false, log: [] }, cores = cpu / 1000 / dt;
      s.cores = cores; s.name = names[g.exe] || g.exe;
      if (cores >= (s.on ? off : on)) { if (!s.n) s.since = prev; s.n++; s.calm = 0; s.log.push([now, w]); }
      else if (s.on && ++s.calm < leave) { /* a short dip: still rendering */ }
      else { st.delete(g.id); live.delete(g.id); continue; }
      if (!s.on) {
        if (now - s.since > keep) s.since = now - keep;
        s.log = s.log.filter((x) => x[0] > s.since);
        if (s.n >= enter && (one.has(g.exe) || s.log.reduce((t, x) => t + x[1], 0) >= wrote)) s.on = true;
      }
      st.set(g.id, s);
    }
    for (const id of [...st.keys()]) if (!live.has(id)) st.delete(id); // closed
    was = seen; at = now;
    const going = [...st].filter(([, s]) => s.on);
    if (!going.length) return cur = null;
    if (cur && going.some(([id]) => id === cur.id)) return cur;
    const [id, s] = going.sort((a, b) => b[1].cores - a[1].cores)[0];
    return cur = { id, name: s.name, since: s.since };
  }
  return { step, reset };
}

// ---------------------------------------------------------------- Windows
let api = null;
function load() {
  if (api) return api;
  const koffi = require('koffi'), k = koffi.load('kernel32.dll');
  koffi.struct('TikkoIo', { r: 'uint64', w: 'uint64', o: 'uint64', rb: 'uint64', wb: 'uint64', ob: 'uint64' });
  return api = {
    snap: k.func('intptr_t __stdcall CreateToolhelp32Snapshot(uint32 flags, uint32 pid)'),
    first: k.func('bool __stdcall Process32FirstW(intptr_t h, void *e)'), next: k.func('bool __stdcall Process32NextW(intptr_t h, void *e)'), // PROCESSENTRY32W read by hand: much lighter
    open: k.func('intptr_t __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)'), close: k.func('bool __stdcall CloseHandle(intptr_t h)'),
    times: k.func('bool __stdcall GetProcessTimes(intptr_t h, _Out_ uint64 *born, _Out_ uint64 *ended, _Out_ uint64 *kernel, _Out_ uint64 *user)'),
    io: k.func('bool __stdcall GetProcessIoCounters(intptr_t h, _Out_ TikkoIo *c)'),
    full: k.func('bool __stdcall QueryFullProcessImageNameW(intptr_t h, uint32 flags, _Out_ uint16 *name, _Inout_ uint32 *size)'),
  };
}
// Every process: [{ pid, ppid, exe }]. Names only, no handle is opened.
function processes() {
  const a = load(), h = a.snap(2, 0), out = []; if (!h || Number(h) === -1) return out;
  try {
    const e = Buffer.alloc(568); e.writeUInt32LE(568, 0);
    for (let ok = a.first(h, e); ok; ok = a.next(h, e)) { let z = 44; while (z < 564 && e.readUInt16LE(z)) z += 2; out.push({ pid: e.readUInt32LE(8), ppid: e.readUInt32LE(32), exe: e.toString('utf16le', 44, z) }); }
  } finally { a.close(h); }
  return out;
}
const ms = (ft) => Number(ft) / 1e4; // 100 ns -> ms
// What each listed program and the processes it opened used so far. Only these are opened, with query access.
function look(names = NAMES) {
  const a = load(), out = [];
  for (const g of groups(processes(), names)) {
    const use = []; let path = '';
    for (const pid of g.pids) {
      const h = a.open(0x1000, false, pid); if (!h) continue;
      try {
        const b = [0n], x = [0n], kt = [0n], ut = [0n], io = {};
        if (!a.times(h, b, x, kt, ut)) continue;
        use.push({ pid, born: ms(b[0]) - 11644473600000, cpu: ms(kt[0]) + ms(ut[0]), write: a.io(h, io) ? Number(io.wb) : 0 });
        if (pid === g.pids[0]) { const s = new Uint16Array(1024), n = [1024]; if (a.full(h, 0, s, n)) path = String.fromCharCode(...s.subarray(0, n[0])); }
      } finally { a.close(h); }
    }
    if (use.length && use[0].pid === g.pids[0]) out.push({ id: idOf(path || g.exe), exe: g.exe, use });
  }
  return out;
}

// ---------------------------------------------------------------- the app
// Called by the app once a second. quiet: a test copy, which never looks at the real programs. A render found a bit late takes back the seconds it was counted as idle, in the timeline and in the programs.
function createRender({ line, clock, RENDER, quiet = false, watch = createWatch(quiet ? { read: () => [] } : {}) }) {
  let cur = null, book = [], test = null; // book: idle seconds of the last minutes, [ms, day, program, secs]
  return {
    // away: nobody at the PC (idle or locked) and not paused; names: the timeline keeps program names. Returns { id, name } or null.
    now(data, { away, at, names }) {
      const r = watch.step(away, at);
      if (r && (!cur || cur.id !== r.id)) {
        for (const [k, s] of line.relabel(r.since, at, RENDER, names ? r.id : '')) clock.rendered(data, r.id, s, k);
        clock.unidle(data, book.filter((x) => x[0] > r.since).map((x) => x.slice(1))); book = [];
      }
      if (!away) book = [];
      return cur = r;
    },
    // After counting a second: render time for the program, or idle time kept in case it turns out to be a render.
    count(data, { at, secs, counted, why }) {
      if (!secs) return; const k = dayKey(new Date(at));
      if (cur) clock.rendered(data, cur.id, secs, k);
      else if (why === 'idle' && counted) { book.push([at, k, counted, secs]); while (book.length && book[0][0] < at - 16 * 60000) book.shift(); }
    },
    // Name of each program with render time, for the screen.
    names(data) { const out = {}, n = test || NAMES; for (const b of clock.RENDER_BOXES) for (const c of Object.values(data[b] || {})) for (const id of Object.keys(c)) out[id] = n[exeOf(id)] || exeOf(id).replace(/\.exe$/, ''); if (cur) out[cur.id] = cur.name; return out; },
    // Test copy only: another list and faster samples; without a list, it looks at nothing.
    test(o) { test = o.names; watch = createWatch({ ...o, read: o.read || (o.names ? (n) => look(n) : () => []) }); cur = null; book = []; },
  };
}
module.exports = { NAMES, BATCH, groups, createWatch, createRender, look, processes };
