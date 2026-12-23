const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const { parse, createReader, editorOf, HOLD } = require('../src/core/titles'), { createProjects, readMoney, worth, family } = require('../src/core/projects'), report = require('../src/core/report'), xlsx = require('../src/core/xlsx');
const AE = 'c:\\adobe\\after effects 2025\\afterfx.exe', PR = 'c:\\adobe\\premiere\\adobe premiere pro.exe', BL = 'c:\\blender 4.2\\blender.exe', D = (d, h = 10, m = 0, s = 0) => new Date(2026, 11, d, h, m, s), K = (d) => `2026-12-${String(d).padStart(2, '0')}`;
const F = (name, folder = 'C:\\Jobs\\Padaria', ext = 'aep') => ({ name, ext, folder });
const fresh = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-')), file = path.join(dir, 'projetos.json'), p = createProjects({ file }); p.set({ on: true, rate: 80, currency: 'BRL' }); return { dir, file, p, end: () => fs.rmSync(dir, { recursive: true, force: true }) }; };
const times = (o = {}) => ({ apps: [{ id: AE, name: 'After Effects 2025' }, { id: PR, name: 'Premiere Pro' }, { id: BL, name: 'Blender' }], days: {}, idleDays: {}, months: {}, idleMonths: {}, ...o });
const go = (p, f, secs, now, x = {}) => p.count(f, { ed: 'ae', prog: AE, idle: false, secs, now, ...x });

test('titles: After Effects and Premiere give name and folder, Photoshop only the name', () => {
  assert.deepEqual(parse('ae', 'Adobe After Effects 2025 - C:\\pasta\\cliente\\video.aep *'), { name: 'video', ext: 'aep', folder: 'C:\\pasta\\cliente' });
  assert.deepEqual(parse('ae', 'Adobe After Effects 2025 - \\\\servidor\\jobs\\a - b.AEP'), { name: 'a - b', ext: 'aep', folder: '\\\\servidor\\jobs' });
  assert.deepEqual(parse('pr', 'Adobe Premiere Pro 2025 - D:\\x\\corte.final.prproj *'), { name: 'corte.final', ext: 'prproj', folder: 'D:\\x' });
  assert.deepEqual(parse('ps', 'capa.psd @ 66,7% (RGB/8) *'), { name: 'capa', ext: 'psd', folder: '' }); assert.deepEqual(parse('ps', 'logo @ 2.psd @ 100% (Camada 1, RGB/8#) *'), { name: 'logo @ 2', ext: 'psd', folder: '' });
  assert.equal(parse('ps', 'capa.psd (Recuperado) @ 50% (RGB/8)').name, 'capa'); assert.deepEqual(parse('ae', 'Adobe After Effects 2025 - C:\\solto.aep'), { name: 'solto', ext: 'aep', folder: '' });
});
test('titles: nothing saved is not a project, and a dialog is not an answer', () => {
  for (const [e, t] of [['ae', 'Adobe After Effects 2025 - Projeto sem título.aep *'], ['ae', 'Adobe After Effects 2025 - Untitled Project.aep'], ['pr', 'Adobe Premiere Pro 2025'], ['ps', 'Adobe Photoshop 2025'], ['ps', 'Sem Título-1 @ 100% (RGB/8) *'], ['ps', 'Untitled-1 @ 33.3% (RGB/8)']]) assert.equal(parse(e, t), 'none', t);
  for (const [e, t] of [['ae', 'Configurações de composição'], ['ae', 'After Effects'], ['pr', 'Exportar configurações'], ['ps', 'Adobe Photoshop'], ['ps', 'Salvar como'], ['ae', '']]) assert.equal(parse(e, t), null, t);
  assert.equal(parse('ps', 'Camada 1.psb @ 100% (RGB/8)'), 'keep');
});
test('titles: an autosave counts for the project it came from', () => {
  assert.deepEqual(parse('ae', 'Adobe After Effects 2025 - C:\\p\\Adobe After Effects Auto-Save\\video auto-save 12.aep'), { name: 'video', ext: 'aep', folder: 'C:\\p' });
  assert.deepEqual(parse('pr', 'Adobe Premiere Pro 2025 - C:\\p\\Adobe Premiere Pro Auto-Save\\corte--1b2c3d4e-0000-4111-8222-123456789abc-2026-12-22_10-11-12.prproj'), { name: 'corte', ext: 'prproj', folder: 'C:\\p' });
  assert.deepEqual(parse('pr', 'Adobe Premiere Pro 2025 - C:\\p\\Adobe Premiere Pro Auto-Save\\corte-3.prproj'), { name: 'corte', ext: 'prproj', folder: 'C:\\p' }); assert.equal(parse('ae', 'Adobe After Effects 2025 - C:\\p\\video auto-save 12.aep').name, 'video auto-save 12', 'only inside the autosave folder');
});
test('only the three programs', () => { assert.deepEqual([AE, PR, 'C:\\A\\Photoshop.exe', 'C:\\A\\AfterFX (Beta).exe', 'C:\\A\\Adobe Media Encoder.exe', BL, ''].map(editorOf), ['ae', 'pr', 'ps', 'ae', '', '', '']); });
test('reader: a dialog keeps the project for a while, another process or an empty program does not', () => {
  let t = 0, list = []; const r = createReader({ titles: () => list, now: () => t }), see = (l, pid = 7) => { list = l; const f = r('ae', pid); return f && f.name; }, main = 'Adobe After Effects 2025 - C:\\p\\video.aep';
  assert.equal(see([main, main]), 'video'); assert.equal(see(['Composição', main]), 'video'); t = 60e3; assert.equal(see(['Fila', 'Fila']), 'video'); t = HOLD; assert.equal(see(['Fila', 'Fila']), null);
  see([main, main]); assert.equal(see(['Fila', 'Fila'], 8), null); see([main, main]); assert.equal(see(['Adobe After Effects 2025 - Untitled Project.aep']), null); assert.equal(see(['Fila', 'Fila']), null, 'closed for real');
});

test('same name in two folders, renamed, and the folder is never written', () => {
  const { p, file, end } = fresh(), a = go(p, F('video'), 60, D(1)), b = go(p, F('VIDEO', 'C:\\Jobs\\Oficina Secreta'), 60, D(1)); assert.notEqual(a, b); assert.equal(go(p, F('Video', 'c:\\jobs\\padaria'), 60, D(1)), a, 'letter case does not matter');
  assert.deepEqual(p.d.projects.map((x) => x.name), ['video', 'VIDEO (2)']); p.save(); const t = fs.readFileSync(file, 'utf8'); assert.ok(!/Jobs|Padaria|Secreta|aep/i.test(t), t);
  assert.deepEqual(createProjects({ file }).d, JSON.parse(t)); end();
});
test('midnight, idle, and the clock moved back', () => {
  const { p, end } = fresh(), a = go(p, F('video'), 1, D(1, 23, 59, 59)); go(p, F('video'), 1, D(2, 0, 0, 0)); go(p, F('video'), 5, D(2, 0, 0, 5), { idle: true }); go(p, F('video'), 2, D(1, 23, 0, 0)); go(p, F('video'), 0, D(1)); go(p, F('video'), -5, D(1));
  assert.deepEqual(p.d.days, { [K(1)]: { [a + '|0']: [3, 0] }, [K(2)]: { [a + '|0']: [1, 5] } }); assert.deepEqual([p.project(a).total, p.project(a).idle], [4, 5]); end();
});
test('off: nothing is counted or named', () => { const { p, end } = fresh(); p.set({ on: false }); assert.equal(go(p, F('video'), 60, D(1)), ''); assert.deepEqual([p.d.projects, p.d.days], [[], {}]); end(); });

test('no minute counts twice: a whole program in a client is worth what the projects left', () => {
  const { p, end } = fresh(), A = p.addClient('Padaria'), B = p.addClient('Oficina'); const v = go(p, F('video'), 3600, D(1)), w = go(p, F('outro', 'C:\\Jobs\\Oficina'), 1800, D(1)), s = go(p, F('segredo', 'C:\\x'), 600, D(1)); p.edit(v, { client: A }); p.edit(w, { client: B });
  p.setApp(AE, A); p.setApp(BL, A); const t = times({ days: { [K(1)]: { [AE]: 7200, [BL]: 900 } }, idleDays: { [K(1)]: { [AE]: 60 } } });
  const active = () => Object.fromEntries([...p.items(t).values()].map((x) => [x.name, (x.days[K(1)] || [0])[0]]));
  assert.deepEqual(active(), { video: 3600, outro: 1800, segredo: 600, 'After Effects 2025': 1200, Blender: 900 }); assert.equal(Object.values(active()).reduce((a, b) => a + b, 0), 7200 + 900);
  p.skip(s); assert.equal(active()['After Effects 2025'], 1200, 'a file not to be recorded does not go to the client'); go(p, F('segredo', 'C:\\x'), 300, D(1)); t.days[K(1)][AE] += 300; assert.equal(active()['After Effects 2025'], 1200); assert.equal(p.d.projects.length, 2);
  p.drop(w); assert.equal(active()['After Effects 2025'], 1200, 'a deleted project does not go to the client either');
  p.setApp(AE, B); assert.deepEqual(p.d.clients.map((c) => c.apps.map((a) => a.id)), [[BL], [AE]], 'one client at a time'); assert.equal(p.report(t, { client: A }, 'BRL').mins, 75); assert.equal(p.report(t, { client: B }, 'BRL').mins, 20);
  t.days[K(1)][AE] = 10; assert.equal(active()['After Effects 2025'], 0, 'never below zero'); end();
});
test('old months of a program: only when the whole month is inside', () => {
  const { p, end } = fresh(), A = p.addClient('Padaria'); p.setApp(BL, A); const t = times({ months: { '2025-03': { [BL]: 7200 } }, days: { [K(1)]: { [BL]: 3600 } } });
  assert.equal(p.report(t, { client: A }, 'BRL').mins, 180); assert.equal(p.report(t, { client: A, from: '2025-03-10', to: K(31) }, 'BRL').mins, 60); assert.equal(p.report(t, { client: A, from: '2025-03-01', to: '2025-03-31' }, 'BRL').mins, 120); end();
});
test('joining: time, later openings and older joins all go to the same one', () => {
  const { p, end } = fresh(), a = go(p, F('video'), 60, D(1)), b = go(p, F('render', 'C:\\r', 'prproj'), 120, D(1), { ed: 'pr', prog: PR }), c = go(p, F('teste', 'C:\\t'), 30, D(2)); assert.equal(p.merge(c, b), true); assert.equal(p.merge(b, a), true); assert.equal(p.merge(a, a), false);
  assert.equal(go(p, F('teste', 'C:\\t'), 10, D(2)), a); assert.equal(p.project(a).total, 220); assert.deepEqual(p.d.days, { [K(1)]: { [a + '|0']: [60, 0], [a + '|1']: [120, 0] }, [K(2)]: { [a + '|0']: [40, 0] } }); end();
});
test('versions of the same file become a question, not a decision', () => {
  const { p, end } = fresh(), A = p.addClient('Padaria'), a = go(p, F('corte_v1'), 60, D(1)); p.edit(a, { client: A }); const b = go(p, F('corte_v2'), 60, D(1)); assert.deepEqual([p.project(b).near, p.project(b).client], [a, A]);
  const c = go(p, F('abertura'), 60, D(1)), d = go(p, F('abertura 2'), 60, D(1)), e = go(p, F('ep 1'), 60, D(1)), f = go(p, F('ep 2'), 60, D(1)), g = go(p, F('corte_v3', 'C:\\outra'), 60, D(1)); assert.deepEqual([c, d, e, f, g].map((x) => p.project(x).near), ['', c, '', '', '']);
  p.merge(d, c); assert.equal(p.project(go(p, F('abertura 3'), 60, D(1))).near, c); p.edit(b, { near: '' }); assert.equal(p.project(b).near, ''); assert.deepEqual(['corte_v2', 'Capa - Cópia', 'capa final (2)', 'v2', 'ep 1'].map(family), ['corte', 'capa', 'capa', 'v2', 'ep 1']); end();
});
test('deleting leaves nothing on disk, not even in the copy', () => {
  const { p, dir, file, end } = fresh(), has = (w) => fs.readdirSync(dir).some((f) => fs.readFileSync(path.join(dir, f), 'utf8').includes(w)), a = go(p, F('segredo'), 100, D(1)); go(p, F('capa'), 100, D(1)); p.save(); p.touch(); p.save(); assert.ok(has('segredo'));
  p.drop(a); p.save(); assert.equal(has('segredo'), false); assert.equal(p.d.days[K(1)]['-|0'][0], 100); p.addClient('Padaria'); p.save(); p.wipe(); assert.ok(!has('capa') && !has('Padaria')); assert.deepEqual([p.on, p.d.rate, p.d.projects.length], [true, 0, 0]); end();
});
test('not recorded and back again; passing files are swept', () => {
  const { p, end } = fresh(), a = go(p, F('a1', 'C:\\a'), 60, D(1)), b = go(p, F('b1', 'C:\\b'), 60, D(1)); p.merge(b, a); p.skip(a); assert.equal(go(p, F('b1', 'C:\\b'), 60, D(1)), ''); p.unskip('a1'); assert.ok(go(p, F('b1', 'C:\\b'), 60, D(1)));
  go(p, F('foto', '', 'jpg'), 20, D(1)); assert.equal(p.sweep(D(1)), 0); assert.equal(p.sweep(D(2)), 1); assert.ok(!p.d.projects.some((x) => x.name === 'foto')); end();
});
test('broken file: uses the copy, then starts again without losing the evidence', () => {
  const { p, dir, file, end } = fresh(); go(p, F('video'), 60, D(1)); p.save(); p.touch(); p.save(); fs.writeFileSync(file, '{x'); assert.equal(createProjects({ file }).d.projects[0].name, 'video'); fs.writeFileSync(file, '{x'); fs.writeFileSync(file + '.bak', '[]'); assert.equal(createProjects({ file }).d.projects.length, 0); assert.ok(fs.readdirSync(dir).some((f) => /estragado/.test(f)));
  fs.writeFileSync(file, JSON.stringify({ v: 1, on: 1, projects: [null, { id: 'x' }, { id: 'a'.repeat(16), name: 'ok', rate: 'x', client: 'zz' }], days: { x: 1, [K(1)]: { [`${'a'.repeat(16)}|9`]: [1, 1] } }, clients: 3 })); const q = createProjects({ file }).d; assert.deepEqual([q.on, q.projects.length, q.projects[0].rate, q.projects[0].client, q.days], [false, 1, null, '', {}]); end();
});

test('values typed the way people type them', () => {
  for (const [t, n] of [['80', 80], ['80,50', 80.5], ['80.5', 80.5], ['1.200,00', 1200], ['1,200.00', 1200], ['1.200', 1200], ['R$ 95', 95], ['', null], ['  ', null], ['0', 0]]) assert.equal(readMoney(t), n, t); for (const t of ['abc', '-5', '99999999']) assert.ok(Number.isNaN(readMoney(t)), t);
  assert.deepEqual([worth(90, 80, 'BRL'), worth(1, 100, 'BRL'), worth(75, 3000, 'JPY'), worth(50, 0.3, 'BRL')], [120, 1.67, 3750, 0.25]);
});
test('rates: project, then client, then the default; the summary matches the report', () => {
  const { p, end } = fresh(), A = p.addClient('Padaria'), v = go(p, F('video'), 5400 + 59, D(21)), w = go(p, F('capa'), 1800, D(22)), x = go(p, F('solto', 'C:\\s'), 3600, D(22)); p.edit(v, { client: A }); p.edit(w, { client: A, rate: 100 });
  const s = p.summary(times(), 'week', '', D(22, 18), 'BRL'), line = (id) => s.apps.find((a) => a.id === id); assert.deepEqual([line(v).mins, line(v).value, line(w).value, line(x).value, s.mins, s.value], [90, 120, 50, 80, 180, 250]); assert.equal(s.bars.length, 7); assert.equal(new Set(s.apps.map((a) => a.color)).size, 3); p.edit(v, { color: p.project(w).slot }); { const c = p.summary(times(), 'week', '', D(22, 18), 'BRL').apps; assert.ok(new Set(c.map((a) => a.color)).size === 3 && !c.some((a) => a.other), 'a picked color never sends another project to Others'); }
  p.editClient(A, { rate: 60 }); const r = p.report(times(), { client: A, from: K(20), to: K(26) }, 'BRL'); assert.deepEqual([r.title, r.mins, r.value, r.lines.map((l) => [l.name, l.mins, l.rate, l.value])], ['Padaria', 120, 140, [['video', 90, 60, 90], ['capa', 30, 100, 50]]]);
  assert.equal(p.report(times(), { project: v }, 'BRL').client, 'Padaria'); p.dropClient(A); assert.equal(p.project(v).client, ''); end();
});
test('report: days, lines and total add up to the minute, whatever the leftover seconds', () => {
  const { p, end } = fresh(), A = p.addClient('X'); let sum = 0; for (let d = 1; d <= 20; d++) { const n = 100 + ((d * 7919) % 5000); sum += n; const a = go(p, F('video'), n, D(d)); if (d === 1) p.edit(a, { client: A }); }
  const r = p.report(times(), { client: A }, 'BRL'); assert.equal(r.mins, Math.floor(sum / 60)); assert.equal(r.days.reduce((s, d) => s + d.mins, 0), r.mins); assert.equal(r.lines[0].mins, r.mins); end();
});

// Reads the zip back: central directory, sizes and checksums.
function unzip(b) {
  const end = b.length - 22; assert.equal(b.readUInt32LE(end), 0x06054b50); const n = b.readUInt16LE(end + 10), out = {}; let at = b.readUInt32LE(end + 16);
  for (let i = 0; i < n; i++) { assert.equal(b.readUInt32LE(at), 0x02014b50); const crc = b.readUInt32LE(at + 16), size = b.readUInt32LE(at + 20), full = b.readUInt32LE(at + 24), len = b.readUInt16LE(at + 28), name = b.toString('utf8', at + 46, at + 46 + len), from = b.readUInt32LE(at + 42); assert.equal(b.readUInt32LE(from), 0x04034b50); const s = from + 30 + b.readUInt16LE(from + 26), raw = zlib.inflateRawSync(b.subarray(s, s + size)); assert.equal(raw.length, full); assert.equal(zlib.crc32(raw), crc); out[name] = raw.toString('utf8'); at += 46 + len; }
  return out;
}
test('spreadsheet and page: numbers as numbers, only this client, nothing else', () => {
  const { p, end } = fresh(), A = p.addClient('Padaria <Sol> & Cia'), B = p.addClient('Concorrente'), v = go(p, F('video'), 5400, D(21)); go(p, F('video'), 600, D(21), { idle: true }); p.edit(v, { client: A }); p.edit(go(p, F('rival', 'C:\\r'), 3600, D(21)), { client: B });
  const r = p.report(times(), { client: A }, 'BRL'), o = { en: false, values: true, issuer: 'Ana "Lu"', from: K(20), to: K(26), today: K(22) }, z = unzip(report.book(r, o)), s1 = z['xl/worksheets/sheet1.xml'], html = report.page(r, o);
  assert.ok(s1.includes('<v>0.0625</v>') && s1.includes('<f>ROUND(B7*24*C7,2)</f><v>120</v>') && s1.includes('<f>SUM(B7:B7)</f><v>0.0625</v>') && s1.includes('Padaria &lt;Sol&gt; &amp; Cia')); assert.ok(z['xl/worksheets/sheet2.xml'].includes(`<v>${xlsx.serial(K(21))}</v>`)); assert.equal(xlsx.serial('2026-01-01'), 46023);
  for (const t of [html, ...Object.values(z)]) assert.ok(!/rival|Concorrente|Tikko|ocios|undefined|NaN/i.test(t)); assert.ok(html.includes('1h 30min') && /R\$\s120,00/.test(html) && !html.includes('<Sol>'));
  const bare = { ...o, values: false }; assert.ok(!/R\$|Valor/.test(report.page(r, bare))); assert.ok(!/Valor|ROUND/.test(unzip(report.book(r, bare))['xl/worksheets/sheet1.xml'])); assert.equal(report.fileName(r, o), 'Relatório - Padaria Sol & Cia - 2026-12-20 a 2026-12-26'); assert.ok(!/Cliente|Valor|Horas/.test(report.page(r, { ...o, en: true }))); end();
});
