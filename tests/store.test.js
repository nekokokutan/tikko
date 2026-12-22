const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const s = require('../src/core/store');
const semCor = (apps) => apps.map(({ slot, ...a }) => a); // the automatic color is covered in clock.test.js
test('grava, lê de volta e sobrevive a arquivo estragado', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-')), f = path.join(dir, 'tikko.json');
  const d = s.DEFAULTS(); d.apps.push({ id: 'c:\\a.exe', path: 'C:\\a.exe', name: 'A', total: 9 }); d.config.keys.pause = 'Ctrl+Alt+P';
  s.save(f, d); s.save(f, d);
  assert.deepEqual(semCor(s.load(f).apps), d.apps);
  fs.writeFileSync(f, '{estragado');
  assert.equal(s.load(f).apps[0].total, 9, 'usa a cópia .bak');
  fs.rmSync(dir, { recursive: true, force: true });
  const zero = s.load(path.join(dir, 'nada.json'));
  assert.equal(zero.config.idleLimit, 60); assert.deepEqual(zero.config.keys, { pause: '', bar: '' }); assert.equal(zero.config.bar, false); assert.equal(zero.config.lang, '', 'idioma vazio = o do Windows');
});

const D = 'C:\\L\\Discord\\', OLD = {
  config: { lang: 'en', idleLimit: 300, keys: { pause: 'Ctrl+Alt+P' } },
  apps: [
    { id: 'c:\\l\\discord\\app-1.0.9123\\discord.exe', path: D + 'app-1.0.9123\\Discord.exe', name: 'Conversa', total: 100 },
    { id: 'c:\\ae 2024\\afterfx.exe', path: 'C:\\AE 2024\\AfterFX.exe', name: 'AE 24', total: 7 },
    { id: 'c:\\ae 2025\\afterfx.exe', path: 'C:\\AE 2025\\AfterFX.exe', name: 'AE 25', total: 8 },
    { id: 'c:\\l\\discord\\app-1.0.9200\\discord.exe', path: D + 'app-1.0.9200\\Discord.exe', name: 'Discord', total: 40 },
  ],
  days: { '2026-12-20': { 'c:\\l\\discord\\app-1.0.9123\\discord.exe': 90, 'c:\\l\\discord\\app-1.0.9200\\discord.exe': 10, 'c:\\ae 2024\\afterfx.exe': 7 }, '2026-12-21': { 'c:\\l\\discord\\app-1.0.9200\\discord.exe': 30 } },
};
const tmp = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-')); return { dir, f: path.join(dir, 'tikko.json'), end: () => fs.rmSync(dir, { recursive: true, force: true }) }; };
const when = new Date(2026, 11, 22), DISC = 'c:\\l\\discord\\app-#\\discord.exe';
test('arquivo antigo: mantém o total, não inventa ocioso, junta o repetido e guarda uma cópia só', () => {
  const { f, end } = tmp(), raw = JSON.stringify(OLD); fs.writeFileSync(f, raw);
  const d = s.load(f, when);
  assert.deepEqual(semCor(d.apps), [
    { id: DISC, path: D + 'app-1.0.9200\\Discord.exe', name: 'Conversa', total: 140, idle: 0 },
    { id: 'c:\\ae 2024\\afterfx.exe', path: 'C:\\AE 2024\\AfterFX.exe', name: 'AE 24', total: 7 }, { id: 'c:\\ae 2025\\afterfx.exe', path: 'C:\\AE 2025\\AfterFX.exe', name: 'AE 25', total: 8 },
  ]);
  assert.deepEqual(d.days, { '2026-12-20': { [DISC]: 100, 'c:\\ae 2024\\afterfx.exe': 7 }, '2026-12-21': { [DISC]: 30 } });
  assert.deepEqual([d.idleDays, d.months, d.idleMonths, d.idleSince, d.v], [{}, {}, {}, '2026-12-22', 2]);
  assert.equal(d.config.idleLimit, 300); assert.equal(d.config.lang, 'en'); assert.equal(d.config.keys.pause, 'Ctrl+Alt+P');
  assert.equal(fs.readFileSync(f + '.antes-resumo', 'utf8'), raw);
  s.save(f, d); d.apps[0].total++; s.save(f, d);
  assert.deepEqual(s.load(f, new Date(2027, 0, 5)), d, 'abrir de novo não muda nada');
  fs.writeFileSync(f, JSON.stringify({ ...OLD, apps: [] })); s.load(f, when);
  assert.equal(fs.readFileSync(f + '.antes-resumo', 'utf8'), raw, 'a cópia é feita só uma vez'); end();
});
test('.bak antiga também abre, depois da primeira gravação nova', () => {
  const { f, end } = tmp(); fs.writeFileSync(f, JSON.stringify(OLD)); s.save(f, s.load(f, when)); // the .bak is now the old one
  fs.writeFileSync(f, '{estragado'); const d = s.load(f, when);
  assert.equal(d.apps[0].total, 140); assert.equal(d.apps.length, 3); end();
});
test('começo do zero não cria cópia nem data de ocioso; pedaços estranhos não derrubam', () => {
  const { dir, f, end } = tmp(); assert.equal(s.load(f).idleSince, ''); assert.deepEqual(fs.readdirSync(dir), []);
  fs.writeFileSync(f, JSON.stringify({ v: 2, apps: [null, 5, { id: 'c:\\a.exe', name: 'A', total: 3 }], days: { '2026-01-01': null }, config: null }));
  const d = s.load(f); assert.deepEqual(semCor(d.apps), [{ id: 'c:\\a.exe', name: 'A', total: 3, path: 'c:\\a.exe' }]); assert.deepEqual(d.days, { '2026-01-01': {} }); end();
});
