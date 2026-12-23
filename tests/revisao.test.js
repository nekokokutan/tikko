// What the reviews of 1.3.0 found, so that it does not come back.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { parse } = require('../src/core/titles'), { readMoney } = require('../src/core/projects');
test('a project never saved is not a project, in any language', () => {
  for (const t of ['Unbenanntes Projekt', 'Projet sans titre', 'Progetto senza titolo', 'Naamloos project', 'Без имени', '無題']) assert.equal(parse('ae', `Adobe After Effects 2025 - ${t}.aep *`), 'none', t);
  assert.equal(parse('ae', 'Adobe After Effects CS6 - Untitled Project.aep'), 'none'); assert.equal(parse('ae', 'Adobe After Effects CS6'), 'none'); assert.equal(parse('ps', 'Adobe Photoshop CS6'), 'none');
  assert.equal(parse('ae', 'Adobe After Effects CS6 - C:\\x\\video.aep').name, 'video');
});
test('odd amounts are refused or read right', () => { assert.equal(readMoney('0,999'), 0.999); assert.ok(Number.isNaN(readMoney('1e3'))); assert.equal(readMoney('1.200'), 1200); assert.equal(readMoney('1.200,50'), 1200.5); assert.equal(readMoney('R$ 80'), 80); assert.equal(readMoney('80 reais'), 80); });
test('sending turned off on another PC: this one does not count twice', () => {
  const appJs = require.resolve('../src/conta/cliente/app.js'), was = require.cache[appJs]; let got = null;
  require.cache[appJs] = { id: appJs, filename: appJs, loaded: true, exports: { newer: () => false, ligarApp: (o) => { got = o; return { client: { docs: { list: async () => ({ error: 'net' }) } }, start() {}, saved() {}, told() {} }; } } };
  const conta = require.resolve('../src/conta/conta-tikko.js'); delete require.cache[conta]; const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-teste-')), store = require('../src/core/store');
  try {
    const id = 'c:\\program files\\videolan\\vlc\\vlc.exe', d = store.DEFAULTS(); d.config.auto = true; Object.assign(d, { apps: [{ id, path: id, name: 'VLC', total: 3600, idle: 0, auto: true }], days: { '2026-12-20': { [id]: 3600 } } });
    const c = require(conta).ligar({ app: { getPath: () => tmp, getVersion: () => '1.3.0' }, win: () => null, saved: null, data: () => d, defaults: store.DEFAULTS, lang: () => 'pt', save() {}, changed() {}, push() {}, log() {}, test: { url: 'http://127.0.0.1:9', dir: tmp } });
    got.onState({ state: 'in' }); const vlc = () => c.shown().apps.find((a) => a.id === id).total; assert.equal(vlc(), 3600);
    const cfg = got.read().config; got.apply({ config: { ...cfg, sendFound: false }, apps: [] }); assert.equal(d.config.sendFound, false); assert.equal(vlc(), 3600);
    got.apply({ config: { ...cfg, sendFound: true }, apps: [] }); assert.equal(vlc(), 3600); d.config.sendFound = false; c.found(false); assert.equal(vlc(), 3600); d.config.sendFound = true; c.found(true); assert.equal(vlc(), 3600);
  } finally { delete require.cache[conta]; if (was) require.cache[appJs] = was; else delete require.cache[appJs]; fs.rmSync(tmp, { recursive: true, force: true }); }
});
