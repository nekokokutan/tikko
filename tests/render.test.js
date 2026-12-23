const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { groups, createWatch, createRender } = require('../src/core/render'), D = require('../src/core/day'), clock = require('../src/core/clock'), store = require('../src/core/store');
const AE = 'c:\\ae\\afterfx.exe', FF = 'c:\\ff\\ffmpeg.exe', BL = 'c:\\bl\\blender.exe';
// Fake Windows: programs with processor time (ms) and bytes written so far.
function fake() {
  const p = {}, reads = { n: 0 };
  const read = () => { reads.n++; return Object.entries(p).map(([id, g]) => ({ id, exe: id.split('\\').pop(), use: g.map((u) => ({ ...u })) })); };
  // cores during the next dt seconds, and bytes written
  const run = (id, cores, dt = 5, bytes = 0, i = 0) => { const u = p[id][i]; u.cpu += cores * dt * 1000; u.write += bytes; };
  return { p, read, reads, run };
}

test('groups: each listed program with what it opened; a listed program opened by another is part of it', () => {
  const list = [{ pid: 4, ppid: 0, exe: 'System' }, { pid: 100, ppid: 4, exe: 'explorer.exe' }, { pid: 200, ppid: 100, exe: 'AfterFX.exe' }, { pid: 210, ppid: 200, exe: 'CEPHtmlEngine.exe' }, { pid: 211, ppid: 210, exe: 'CEPHtmlEngine.exe' },
    { pid: 220, ppid: 200, exe: 'aerender.exe' }, { pid: 300, ppid: 100, exe: 'chrome.exe' }, { pid: 310, ppid: 300, exe: 'ffmpeg.exe' }, { pid: 400, ppid: 100, exe: 'HandBrake.exe' }, { pid: 410, ppid: 400, exe: 'HandBrake.Worker.exe' }, { pid: 500, ppid: 500, exe: 'blender.exe' }];
  assert.deepEqual(groups(list), [{ exe: 'afterfx.exe', pids: [200, 210, 220, 211] }, { exe: 'ffmpeg.exe', pids: [310] }, { exe: 'handbrake.exe', pids: [400, 410] }, { exe: 'blender.exe', pids: [500] }]);
  assert.deepEqual(groups(list, { 'chrome.exe': 'x' }), [{ exe: 'chrome.exe', pids: [300, 310] }], 'the list can be swapped');
});

test('a program that only renders: three heavy samples in a row, then three calm ones to end', () => {
  const f = fake(); f.p[FF] = [{ pid: 9, born: -1000, cpu: 0, write: 0 }]; const w = createWatch({ read: f.read }); const out = [];
  for (let t = 0; t <= 35000; t += 5000) { if (t >= 5000 && t <= 15000) f.run(FF, 1); out.push(w.step(true, t)); if (t === 15000) f.run(FF, 0.1, 5); }
  // samples: 0 base; 5 s, 10 s heavy; 15 s heavy -> render since 0; 20, 25, 30 s calm -> ends on the third
  assert.deepEqual(out.map((x) => (x ? x.name : null)), [null, null, null, 'FFmpeg', 'FFmpeg', 'FFmpeg', null, null]);
  assert.equal(out[3].since, 0); assert.equal(out[3].id, FF);
  const n = f.reads.n; assert.equal(w.step(true, 36000), null); assert.equal(f.reads.n, n, 'no look between samples');
});

test('no false render: program open and still, short peak, preview in a loop, and anything while someone is at the PC', () => {
  const f = fake(); f.p[AE] = [{ pid: 5, born: 0, cpu: 0, write: 0 }]; const w = createWatch({ read: f.read }); let any = false, t = 0;
  const go = (cores, n, bytes = 0, away = true) => { for (let i = 0; i < n; i++) { f.run(AE, cores, 5, bytes); t += 5000; any = any || !!w.step(away, t); } };
  w.step(true, 0); go(0.05, 10); assert.equal(any, false, 'open and still');
  go(2, 2, 1e6); go(0, 1); assert.equal(any, false, 'two heavy samples are not enough');
  go(1.5, 40, 1000); assert.equal(any, false, 'preview in a loop: works hard but writes nothing');
  go(4, 10, 1e7, false); assert.equal(any, false, 'someone at the PC');
});

test('a program that also previews: the render starts back where the heavy work began, at most 15 minutes', () => {
  const f = fake(); f.p[BL] = [{ pid: 7, born: 0, cpu: 0, write: 0 }]; const w = createWatch({ read: f.read }); let r = null, t = 0;
  w.step(true, 0); for (let i = 0; i < 6; i++) { f.run(BL, 3); t += 5000; r = w.step(true, t); } assert.equal(r, null, 'frame not written yet');
  f.run(BL, 3, 5, 3e6); t += 5000; r = w.step(true, t); assert.deepEqual(r, { id: BL, name: 'Blender', since: 0 }, 'first frame written: since the start');
  const g = fake(); g.p[BL] = [{ pid: 7, born: 0, cpu: 0, write: 0 }]; const v = createWatch({ read: g.read }); t = 0; v.step(true, 0);
  for (let i = 0; i < 240; i++) { g.run(BL, 3); t += 5000; v.step(true, t); } g.run(BL, 3, 5, 3e6); t += 5000; assert.equal(v.step(true, t).since, t - 15 * 60000);
});

test('what the program opened counts; a process from before it does not (its number was reused)', () => {
  const f = fake(); f.p[AE] = [{ pid: 5, born: 1000, cpu: 0, write: 0 }, { pid: 6, born: 500, cpu: 0, write: 0 }]; const w = createWatch({ read: f.read, enter: 1 }); w.step(true, 2000);
  f.run(AE, 0.3); f.run(AE, 8, 5, 0, 1); assert.equal(w.step(true, 7000), null, 'old process left out: 0.3 cores');
  f.p[AE].push({ pid: 8, born: 9000, cpu: 3000, write: 0 }); f.run(AE, 0.3); assert.equal(w.step(true, 12000), null, 'new child: 0.3 + 3 s in 5 s = 0.9 cores, but nothing written yet');
  f.p[AE][2].write = 1e6; f.p[AE][2].cpu += 2500; f.run(AE, 0.3); assert.equal(w.step(true, 17000).name, 'After Effects');
});

test('in the app: a render found a bit late takes back its idle seconds, in the timeline and in the programs', () => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-')), 'linha'), line = D.createLine({ dir }), data = store.DEFAULTS(); clock.add(data, AE, 'After Effects');
  const T0 = +new Date(2026, 11, 21, 12, 0, 0), K = '2026-12-21', script = []; let n = 0;
  const watch = { step: (away, at) => script[n++] || null };
  const r = createRender({ line, clock, RENDER: D.RENDER, watch });
  // 20 seconds idle with After Effects in front, then the watcher finds a render that began 5 s after T0
  for (let i = 1; i <= 20; i++) { const at = T0 + i * 1000; assert.equal(r.now(data, { away: true, at, names: true }), null); clock.tick(data, { path: AE, idleSec: 90, idleLimit: 60, now: new Date(at) }); line.add(at - 1000, at, D.IDLE, AE); r.count(data, { at, secs: 1, counted: AE, why: 'idle' }); }
  assert.equal(data.idleDays[K][AE], 20);
  script[20] = script[21] = { id: FF, name: 'FFmpeg', since: T0 + 5000 };
  for (let i = 21; i <= 22; i++) { const at = T0 + i * 1000, x = r.now(data, { away: true, at, names: true }); assert.equal(x.id, FF); line.add(at - 1000, at, D.RENDER, FF); r.count(data, { at, secs: 1 }); }
  assert.deepEqual([data.idleDays[K][AE], data.apps[0].idle, data.renderDays[K][FF], data.apps[0].total], [5, 5, 17, 0], '15 s back from idle, plus 2 s');
  const d = line.day(K); assert.deepEqual(d.seg.map((g) => [g.s - 43200, g.e - 43200, g.st, g.id]), [[0, 5, D.IDLE, AE], [5, 22, D.RENDER, FF]]); assert.deepEqual([d.pc.idle, d.pc.render], [5, 17]);
  assert.deepEqual(r.names(data), { [FF]: 'FFmpeg' }); fs.rmSync(path.dirname(dir), { recursive: true, force: true });
});

const T = (h, m = 0, d = 21) => +new Date(2026, 11, d, h, m, 0), K = '2026-12-21';
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-')), 'linha');
test('timeline: render is its own state, with the program, apart from idle; the day in lines and the strip show it', () => {
  const dir = tmp(), l = D.createLine({ dir }); l.add(T(9), T(12), D.USE, AE); l.add(T(12), T(13, 10), D.RENDER, FF); l.add(T(13, 10), T(13, 15), D.IDLE, AE); l.add(T(13, 15), T(14), D.USE, AE); l.save();
  const d = D.createLine({ dir }).day(K); assert.deepEqual([d.pc.on, d.pc.use, d.pc.render, d.pc.idle], [5 * 3600, 3 * 3600 + 45 * 60, 70 * 60, 5 * 60]);
  const h = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`, b = D.blocks(d);
  assert.deepEqual(b.map((x) => `${h(x.s)}-${h(x.e)} ${x.kind} ${x.id}`), [`9:00-12:00 app ${AE}`, `12:00-13:10 render ${FF}`, '13:10-13:15 idle ', `13:15-14:00 app ${AE}`]); assert.equal(b[1].secs, 4200);
  assert.ok(D.strip(d).cells.some((c) => c.kind === 'render' && c.id === FF));
  l.wipe(new Date(T(18, 0, 22))); const left = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join();
  assert.equal(/ffmpeg|afterfx/.test(left), false); assert.deepEqual([l.day(K).pc.render, l.day(K).pc.idle, l.day(K).pc.use], [4200, 300, 13500], 'deleting the timeline keeps how long');
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
});
test('timeline: an old file opens the same, with no render', () => {
  const dir = tmp(); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '2026-12.json'), JSON.stringify({ v: 1, keys: [AE], days: { 21: { on: [[32400, 43200]], seg: [[32400, 36000, 0, 0], [36000, 39600, 0, 1], [39600, 40000, -1, 2], [40000, 41000, -1, 3]] }, 20: { on: [], seg: [], sum: { on: 7200, use: 3600, idle: 600, pause: 0, closed: 3000, at: 86400 } } } }));
  const l = D.createLine({ dir }), d = l.day(K), old = l.day('2026-12-20').pc;
  assert.deepEqual([d.pc.on, d.pc.use, d.pc.idle, d.pc.pause, d.pc.render, d.pc.closed], [10800, 3600, 4000, 1000, 0, 2200]); assert.deepEqual([old.on, old.use, old.idle, old.render], [7200, 3600, 600, 0]);
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
});
test('render boxes: per program and per day, in the period, merged after a year, reset and removed; active and idle never change', () => {
  const now = new Date(2026, 11, 21, 12), d = store.DEFAULTS(); clock.add(d, AE, 'After Effects'); Object.assign(d.apps[0], { total: 100, idle: 50 });
  clock.rendered(d, AE, 600, '2026-12-20'); clock.rendered(d, FF, 300, '2026-12-20'); clock.rendered(d, FF, 1200, '2026-12-21'); clock.rendered(d, AE, 40, '2025-09-03');
  assert.deepEqual([d.apps[0].total, d.apps[0].idle, JSON.stringify(d.days), JSON.stringify(d.idleDays)], [100, 50, '{}', '{}']);
  const w = clock.renders(d, clock.period(d, 'week', '2026-12-21', now)); // Sunday 20 to Saturday 26
  assert.deepEqual([w.render, w.renders, w.bars[0].render, w.bars[1].render, w.bars[2].render], [2100, [{ id: FF, secs: 1500 }, { id: AE, secs: 600 }], 900, 1200, 0]);
  clock.prune(d, 400, now); assert.deepEqual([d.renderDays['2025-09-03'], d.renderMonths['2025-09']], [undefined, { [AE]: 40 }]);
  const y = clock.renders(d, { kind: 'year', from: '2025-01-01', to: '2025-12-31', bars: [{ date: '2025-09' }, { date: '2025-10' }] }); assert.deepEqual([y.render, y.bars[0].render], [40, 40]);
  assert.equal(clock.renders(d, clock.period(d, 'week', '2026-11-30', now, '2026-11-01')).render, 0, 'week with nothing: no render');
  clock.reset(d, AE); assert.equal(clock.rendered(d, AE), false); assert.deepEqual(d.renderDays['2026-12-20'], { [FF]: 300 });
  clock.remove(d, FF); assert.equal(clock.rendered(d, FF), false);
  const e = store.DEFAULTS(); clock.add(e, BL, 'Blender', true); clock.rendered(e, BL, 900, '2026-12-20'); assert.deepEqual(clock.sweep(e, now), [], 'found by itself and only rendered: stays');
});
test('file: an old one opens with empty render boxes and the same totals; render is saved and read back', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-')), f = path.join(dir, 'tikko.json');
  fs.writeFileSync(f, JSON.stringify({ v: 2, config: { auto: true }, apps: [{ id: AE, path: 'C:\\ae\\AfterFX.exe', name: 'After Effects', total: 7200, idle: 600 }], days: { [K]: { [AE]: 7200 } }, idleDays: { [K]: { [AE]: 600 } }, months: {}, idleMonths: {} }));
  const a = store.load(f); assert.deepEqual([a.renderDays, a.renderMonths, a.apps[0].total, a.apps[0].idle, a.days[K][AE]], [{}, {}, 7200, 600, 7200]);
  clock.rendered(a, AE, 4200, K); store.save(f, a); assert.deepEqual(store.load(f).renderDays, { [K]: { [AE]: 4200 } }); fs.rmSync(dir, { recursive: true, force: true });
});
