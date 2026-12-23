const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const G = require('../src/core/games'), clock = require('../src/core/clock'), { createLine, USE, IDLE, LOCK } = require('../src/core/day'), N = require('../src/core/notices');
const H = (h, m = 0) => h * 3600 + m * 60, seg = (s, e, id, st = USE) => ({ s, e, id, st }), game = (id) => id === 'g' || id === 'h';
// Two days by hand. Game g: 20:00-21:00, Chrome 8 min, 21:08-21:30, idle in front 21:30-21:35, break of 25 min, 22:00-22:30, then 23:50 to 0:40 of the next day. Game h: 10:00-10:30.
const DAYS = [
  { key: '2026-12-20', seg: [seg(H(20), H(21), 'g'), seg(H(21), H(21, 8), 'c'), seg(H(21, 8), H(21, 30), 'g'), seg(H(21, 30), H(21, 35), 'g', IDLE), seg(H(21, 35), H(21, 50), '', LOCK), seg(H(22), H(22, 30), 'g'), seg(H(23, 50), 86400, 'g')] },
  { key: '2026-12-21', seg: [seg(0, H(0, 40), 'g'), seg(H(10), H(10, 30), 'h')] },
];
test('sessions: breaks of up to 10 minutes keep it going, idle in front counts, midnight does not cut it', () => {
  const s = G.sessions(DAYS, game);
  assert.deepEqual(s.map((x) => [x.id, x.day, x.from, x.to, x.secs]), [['g', '2026-12-20', H(20), H(21, 35), 5220], ['g', '2026-12-20', H(22), H(22, 30), 1800], ['g', '2026-12-20', H(23, 50), H(0, 40), 3000], ['h', '2026-12-21', H(10), H(10, 30), 1800]]);
  assert.equal(G.topHour(DAYS, game), 20, '20h has 60 min; 0h has 40; 22h has 30');
  const edge = (gap) => G.sessions([{ key: '2026-12-20', seg: [seg(H(9), H(10), 'g'), seg(H(10) + gap, H(11), 'g')] }], game).length;
  assert.equal(edge(600), 1, 'exactly 10 minutes'); assert.equal(edge(601), 2, 'one second more');
  assert.deepEqual(G.sessions(DAYS, () => false), []); assert.equal(G.topHour([], game), -1);
});
test('summary: only games, the biggest first, bars like the Summary, sessions only since the timeline began', () => {
  const data = { apps: [{ id: 'g', total: 50000, idle: 1000 }, { id: 'h', total: 1800, idle: 0 }, { id: 'w', total: 9999, idle: 0 }], days: { '2026-12-20': { g: 5000, w: 4000 }, '2026-12-21': { h: 1800, g: 2400 }, '2026-11-30': { g: 999 } }, idleDays: { '2026-12-20': { g: 300 } }, months: {}, idleMonths: {} };
  const r = clock.period(data, 'week', '2026-12-21', new Date(2026, 11, 22, 12)), get = (k) => DAYS.find((d) => d.key === k) || { seg: [] };
  assert.equal(r.from, '2026-12-20');
  const s = G.summary({ data, r, ids: ['g', 'h'], get, since: '2026-12-20', today: '2026-12-22' });
  assert.deepEqual(s.apps, [{ id: 'g', active: 7400, idle: 300, all: 51000 }, { id: 'h', active: 1800, idle: 0, all: 1800 }]);
  assert.deepEqual([s.active, s.idle], [9200, 300]);
  assert.deepEqual(s.bars.slice(0, 3).map((b) => [b.date, b.active, b.idle, b.by]), [['2026-12-20', 5000, 300, { g: 5000 }], ['2026-12-21', 4200, 0, { h: 1800, g: 2400 }], ['2026-12-22', 0, 0, {}]]);
  assert.deepEqual([s.count, s.longest.secs, s.longest.id, s.avg, s.hour, s.since, s.noLine], [4, 5220, 'g', 2955, 20, '', false], '(5220 + 1800 + 3000 + 1800) / 4');
  const late = G.summary({ data, r, ids: ['g', 'h'], get, since: '2026-12-21', today: '2026-12-22' });
  assert.deepEqual([late.count, late.longest.secs, late.since, late.hour], [2, 2400, '2026-12-21', 0], 'the 20th is before the timeline: only the 40 min after midnight and h');
  assert.deepEqual([G.summary({ data, r, ids: ['g'], get, since: '', today: '2026-12-22' }).noLine, G.summary({ data, r, ids: [], get, since: '2026-12-20' }).apps], [true, []]);
  const old = { ...data, months: { '2025-01': { g: 7200 } }, idleMonths: {} }, y = clock.period(old, 'year', '2025-03-01', new Date(2026, 11, 22));
  const sy = G.summary({ data: old, r: y, ids: ['g'], get, since: '2026-12-20', today: '2026-12-22' }); assert.deepEqual([sy.apps[0].active, sy.bars[0].active, sy.count], [7200, 7200, 0], 'merged month in the year');
});
test('first day of the timeline with names', () => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-t81-')), 'linha'), l = createLine({ dir }), T = (d, h) => +new Date(2026, 11, d, h);
  l.add(T(18, 9), T(18, 10), LOCK); l.add(T(19, 9), T(19, 10), USE, 'c:\\x\\steamapps\\common\\a\\a.exe'); l.on([[T(17, 8), T(17, 9)]], '2026-01-01');
  assert.equal(G.firstNamed((k) => l.day(k), l.first(), '2026-12-22'), '2026-12-19'); assert.equal(G.firstNamed((k) => l.day(k), '', '2026-12-22'), '');
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
});
test('limit: told 10 minutes before and when it is reached, once a day, never mixed with the goals', () => {
  let h = N.fresh(null, '2026-12-22'); const g = { id: 'g', limit: 120 }, run = (secs, apps = [g]) => G.limitsDue(h, apps, () => secs).map((x) => (x.soon ? 'soon' : 'limit'));
  h.keys.push('g|120'); // a goal of 2 h on the same program, already told
  assert.deepEqual(run(6599), []); assert.deepEqual(run(6600), ['soon']); assert.deepEqual(run(6700), []); assert.deepEqual(run(7200), ['limit']); assert.deepEqual(run(9000), []);
  h = N.fresh(h, '2026-12-23'); assert.deepEqual(run(7300), ['limit'], 'both at once: only the limit'); assert.deepEqual(run(7400), []);
  h = N.fresh(null, '2026-12-22'); assert.deepEqual(run(300, [{ id: 'q', limit: 15 }]), ['soon']); assert.deepEqual(run(9e4, [{ id: 'z', limit: 0 }]), []);
  h = N.fresh(null, '2026-12-22'); assert.deepEqual(run(600, [{ id: 'q', limit: 10 }]), ['limit'], 'no notice before a 10 minute limit');
});
test('cover: only from Steam folders on this PC, in the three ways Steam keeps it', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-t81-')), put = (f, t = 'x') => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
  const lib = path.join(root, 'Steam'), exe = path.join(lib, 'steamapps', 'common', 'Jogo Exemplo', 'jogo.exe'), cache = path.join(lib, 'appcache', 'librarycache');
  put(path.join(lib, 'steamapps', 'appmanifest_4242.acf'), '"AppState"\n{\n\t"appid"\t\t"4242"\n\t"name"\t\t"Jogo Exemplo"\n\t"installdir"\t\t"Jogo Exemplo"\n}');
  assert.equal(G.coverFile(exe), '', 'nothing in the cache');
  put(path.join(cache, '4242', 'header.jpg')); assert.equal(G.coverFile(exe), path.join(cache, '4242', 'header.jpg'));
  put(path.join(cache, '4242', 'a1b2', 'library_600x900.jpg')); assert.equal(G.coverFile(exe), path.join(cache, '4242', 'a1b2', 'library_600x900.jpg'), 'the tall cover wins');
  put(path.join(cache, '4242', 'library_600x900.jpg')); assert.equal(G.coverFile(exe), path.join(cache, '4242', 'library_600x900.jpg'));
  // A second library on another drive: the art is in the main Steam folder.
  const lib2 = path.join(root, 'SteamLibrary'), exe2 = path.join(lib2, 'steamapps', 'common', 'Outro', 'bin', 'outro.exe'), main = path.join(root, 'Main');
  put(path.join(lib2, 'steamapps', 'appmanifest_77.acf'), '"installdir"  "Outro"\n"name"  "Outro Jogo"'); put(path.join(main, 'appcache', 'librarycache', '77_library_600x900.jpg'));
  assert.equal(G.coverFile(exe2), ''); assert.equal(G.coverFile(exe2, [main]), path.join(main, 'appcache', 'librarycache', '77_library_600x900.jpg'), 'older flat names');
  assert.equal(G.coverFile('C:\\Games\\Roblox\\versions\\v1\\RobloxPlayerBeta.exe', [main]), '', 'not from Steam: the icon is used');
  assert.equal(G.coverFile(path.join(lib, 'steamapps', 'common', 'Sem Manifesto', 'x.exe'), [main]), '', 'no number, no cover');
  fs.rmSync(root, { recursive: true, force: true });
});
test('the limit is kept in tikko.json only with a value from the list; old files open without it', () => {
  const store = require('../src/core/store'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-t81-')), f = path.join(dir, 'tikko.json');
  fs.writeFileSync(f, JSON.stringify({ v: 2, apps: [{ id: 'c:\\a\\a.exe', path: 'c:\\a\\a.exe', name: 'A', limit: 120 }, { id: 'c:\\b\\b.exe', path: 'c:\\b\\b.exe', name: 'B', limit: 7 }, { id: 'c:\\c\\c.exe', path: 'c:\\c\\c.exe', name: 'C', limit: '120' }, { id: 'c:\\d\\d.exe', path: 'c:\\d\\d.exe', name: 'D' }] }));
  assert.deepEqual(store.load(f).apps.map((a) => a.limit), [120, undefined, undefined, undefined]); fs.rmSync(dir, { recursive: true, force: true });
});
