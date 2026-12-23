const test = require('node:test'), assert = require('node:assert');
const c = require('../src/core/clock');
const fresh = () => ({ apps: [], days: {}, idleDays: {}, months: {}, idleMonths: {}, idleSince: '' });
const now = new Date(2026, 11, 21, 12, 0, 0);

test('conta só o programa da lista, em uso, com a pessoa presente', () => {
  const d = fresh(); c.add(d, 'C:\\Apps\\AfterFX.exe');
  const base = { idleSec: 0, idleLimit: 60, paused: false, now };
  assert.equal(c.tick(d, { ...base, path: 'c:\\apps\\afterfx.EXE' }).counted, 'c:\\apps\\afterfx.exe');
  assert.equal(c.tick(d, { ...base, path: 'C:\\outro.exe' }).why, 'other');
  assert.equal(c.tick(d, { ...base, path: 'C:\\Apps\\AfterFX.exe', idleSec: 61 }).why, 'idle');
  assert.equal(c.tick(d, { ...base, path: 'C:\\Apps\\AfterFX.exe', paused: true }).why, 'paused');
  assert.equal(c.tick(d, { ...base, path: '' }).why, 'other');
  assert.equal(d.apps[0].total, 1);
  assert.deepEqual(c.today(d, d.apps[0].id, now), { active: 1, idle: 1 });
  assert.equal(d.apps[0].idle, 1);
});
test('"nunca parar" ignora a ausência', () => {
  const d = fresh(); c.add(d, 'C:\\a.exe');
  assert.ok(c.tick(d, { path: 'C:\\a.exe', idleSec: 99999, idleLimit: 0, paused: false, now }).counted);
});
test('não repete programa e dá nome a partir do arquivo', () => {
  const d = fresh();
  assert.equal(c.add(d, 'C:\\X\\Photoshop.exe').name, 'Photoshop');
  assert.equal(c.add(d, 'c:\\x\\photoshop.exe'), null);
  assert.equal(c.add(d, 'C:\\Y\\b.exe', 'Meu jogo').name, 'Meu jogo');
});
test('virada do dia separa os tempos e a semana soma certo', () => {
  const d = fresh(); c.add(d, 'C:\\a.exe');
  const t = (when) => c.tick(d, { path: 'C:\\a.exe', idleSec: 0, idleLimit: 60, paused: false, now: when });
  t(new Date(2026, 11, 20, 23, 59, 59)); t(new Date(2026, 11, 21, 0, 0, 0)); t(new Date(2026, 11, 21, 0, 0, 1));
  const w = c.period(d, 'week', '', now);
  assert.deepEqual(w.bars.map((b) => b.active), [1, 2, 0, 0, 0, 0, 0]); assert.equal(w.from, '2026-12-20'); assert.equal(w.to, '2026-12-26');
  assert.equal(d.apps[0].total, 3);
});
test('zerar e remover apagam ativo, ocioso, dias e meses', () => {
  const d = fresh(), A = 'c:\\a.exe', B = 'c:\\b.exe'; c.add(d, 'C:\\a.exe'); c.add(d, 'C:\\b.exe');
  d.months['2020-01'] = { [A]: 50, [B]: 1 }; d.idleMonths['2020-01'] = { [A]: 5 }; d.days['2026-12-21'] = { [A]: 5, [B]: 7 }; d.idleDays['2026-12-21'] = { [A]: 9, [B]: 2 };
  Object.assign(d.apps[0], { total: 55, idle: 14 });
  c.reset(d, A); assert.deepEqual([d.apps[0].total, d.apps[0].idle], [0, 0]); assert.deepEqual(c.today(d, A, now), { active: 0, idle: 0 }); assert.deepEqual(c.today(d, B, now), { active: 7, idle: 2 });
  c.remove(d, B); assert.equal(d.apps.length, 1); assert.equal(JSON.stringify([d.days, d.idleDays, d.months, d.idleMonths]).includes('exe'), false);
});

const P = 'C:\\a.exe', ID = 'c:\\a.exe';
const run = (d, when, o = {}) => c.tick(d, { path: P, idleSec: 0, idleLimit: 60, paused: false, now: when, ...o });
test('ocioso só a partir do limite; pausa e tela bloqueada não contam nada', () => {
  const d = fresh(); c.add(d, P);
  assert.equal(run(d, now, { idleSec: 59.9 }).why, ''); assert.equal(run(d, now, { idleSec: 60 }).why, 'idle'); assert.equal(run(d, now, { idleSec: 5000 }).counted, ID);
  assert.deepEqual(c.today(d, ID, now), { active: 1, idle: 2 });
  for (const idleSec of [0, 5000]) { assert.equal(run(d, now, { idleSec, locked: true }).counted, null); assert.equal(run(d, now, { idleSec, paused: true }).counted, null); }
  assert.equal(run(d, now, { idleSec: 5000, path: 'C:\\outro.exe' }).why, 'other');
  assert.deepEqual([d.apps[0].total, d.apps[0].idle], [1, 2]);
});
test('virada de dia, mês e ano: cada segundo no seu lugar', () => {
  const d = fresh(); c.add(d, P);
  run(d, new Date(2026, 11, 31, 23, 59, 59)); run(d, new Date(2027, 0, 1, 0, 0, 0)); run(d, new Date(2027, 0, 1, 0, 0, 1), { idleSec: 99 });
  const at = new Date(2027, 0, 2, 9), g = (k, a) => { const p = c.period(d, k, a, at); return [p.active, p.idle, p.now]; };
  assert.deepEqual(g('month', ''), [1, 1, true]); assert.deepEqual(g('month', '2026-12-15'), [1, 0, false]);
  assert.deepEqual(g('year', ''), [1, 1, true]); assert.deepEqual(g('year', '2026-01-01'), [1, 0, false]);
  const w = c.period(d, 'week', '', at); // the same week crosses the year
  assert.deepEqual([w.from, w.to, w.active, w.idle], ['2026-12-27', '2027-01-02', 2, 1]); assert.deepEqual(w.bars.map((b) => b.active + b.idle), [0, 0, 0, 0, 1, 2, 0]);
});
test('fevereiro bissexto tem 29 dias; o comum, 28; o ano, 12 meses', () => {
  const d = fresh(); c.add(d, P); d.days['2028-02-29'] = { [ID]: 40 }; d.days['2027-02-28'] = { [ID]: 3 };
  const at = new Date(2028, 2, 1), f = c.period(d, 'month', '2028-02-10', at);
  assert.equal(f.bars.length, 29); assert.equal(f.bars[28].active, 40); assert.equal(f.next, '2028-03-01'); assert.equal(f.prev, '2028-01-01');
  assert.equal(c.period(d, 'month', '2027-02-01', at).bars.length, 28);
  const y = c.period(d, 'year', '', at); assert.equal(y.bars.length, 12); assert.equal(y.bars[1].active, 40); assert.deepEqual([y.bars[2].now, y.bars[2].future, y.bars[3].future], [true, false, true]);
});
test('setas param no primeiro período com tempo e no de agora', () => {
  const d = fresh(); c.add(d, P);
  for (const k of ['week', 'month', 'year']) { const p = c.period(d, k, '', now); assert.deepEqual([p.prev, p.next, p.apps.length, p.avg], ['', '', 0, 0]); }
  d.days['2026-12-08'] = { [ID]: 10 }; d.days['2026-12-21'] = { [ID]: 5 };
  let p = c.period(d, 'week', '', now), n = 0; while (p.prev) { p = c.period(d, 'week', p.prev, now); n++; }
  assert.deepEqual([n, p.from], [2, '2026-12-06']); assert.equal(p.next, '2026-12-13');
  assert.equal(c.period(d, 'week', '2026-12-15', now).apps.length, 0, 'semana vazia no meio');
  assert.equal(c.period(d, 'month', '1999-01-01', now).from, '2026-12-01'); assert.equal(c.period(d, 'month', '2050-01-01', now).now, true); assert.equal(c.period(d, 'x', 'lixo', now).kind, 'week');
});
test('lista por programa em ordem, com média pelos dias que passaram', () => {
  const d = fresh(); c.add(d, P); c.add(d, 'C:\\b.exe'); c.add(d, 'C:\\parado.exe');
  d.days['2026-12-20'] = { [ID]: 100 }; d.days['2026-12-21'] = { [ID]: 100, 'c:\\b.exe': 200 }; d.idleDays['2026-12-21'] = { 'c:\\b.exe': 300, fantasma: 9 };
  const p = c.period(d, 'week', '', now);
  assert.deepEqual(p.apps.map(({ id, active, idle }) => ({ id, active, idle })), [{ id: 'c:\\b.exe', active: 200, idle: 300 }, { id: ID, active: 200, idle: 0 }]); assert.deepEqual([p.active, p.idle, p.avg], [400, 300, 200]);
  assert.deepEqual(c.dayTotal(d, '2026-12-21'), { active: 300, idle: 300 });
});
test('dias antigos viram meses inteiros sem perder um segundo', () => {
  const d = fresh(); c.add(d, P); let sum = 0;
  for (let i = 0; i < 1500; i++) { const k = c.dayKey(new Date(2026, 11, 21 - i)); d.days[k] = { [ID]: i + 1 }; d.idleDays[k] = { [ID]: 2 }; sum += i + 1; }
  const y25 = c.period(d, 'year', '2025-05-05', now), m24 = c.period(d, 'month', '2024-02-01', now);
  c.prune(d, 400, now); const size = JSON.stringify(d).length; c.prune(d, 400, now); assert.equal(JSON.stringify(d).length, size, 'repetir não muda nada');
  const all = (b) => Object.values(d[b]).reduce((s, x) => s + x[ID], 0);
  assert.equal(all('days') + all('months'), sum); assert.equal(all('idleDays') + all('idleMonths'), 3000);
  assert.equal(Object.keys(d.days).sort()[0], '2025-11-01', 'corta só em começo de mês'); assert.ok(Object.keys(d.days).length <= 431);
  const y = c.period(d, 'year', '2025-05-05', now), m = c.period(d, 'month', '2024-02-01', now);
  assert.deepEqual(y, y25); assert.equal(m.active, m24.active); assert.equal(m.avg, 0); assert.equal(m.noDays, true); assert.equal(m24.noDays, false);
  assert.equal(c.period(d, 'month', '2025-11-01', now).noDays, false);
  let w = c.period(d, 'week', '', now); while (w.prev) w = c.period(d, 'week', w.prev, now); assert.equal(w.from, '2025-11-02', 'nenhuma semana pela metade');
});

const X = 'C:\\Users\\u\\AppData\\Local\\';
test('versão no caminho: o mesmo programa depois de atualizar', () => {
  for (const [a, b] of [
    [X + 'Discord\\phoenix-2.0.101989\\Discord.exe', X + 'Discord\\phoenix-2.0.102000\\Discord.exe'],
    [X + 'Discord\\app-1.0.9123\\Discord.exe', X + 'discord\\app-1.0.9200\\Discord.exe'],
    [X + 'slack\\app-4.9.1\\slack.exe', X + 'slack\\app-4.10.0\\slack.exe'],
    ['C:\\Program Files\\Opera\\105.0.4970.21\\opera.exe', 'C:\\Program Files\\Opera\\106.0.1.2\\opera.exe'],
    ['C:\\Program Files\\WindowsApps\\SpotifyAB.SpotifyMusic_1.2.3.0_x64__zpdnekdrzrea0\\Spotify.exe', 'C:\\Program Files\\WindowsApps\\SpotifyAB.SpotifyMusic_1.10.0.0_x64__zpdnekdrzrea0\\Spotify.exe'],
    ['C:\\Unity\\Editor\\2022.3.10f1\\Editor\\Unity.exe', 'C:\\Unity\\Editor\\2022.3.62f1\\Editor\\Unity.exe'],
  ]) { assert.equal(c.idOf(a), c.idOf(b), a); assert.equal(c.idOf(c.idOf(a)), c.idOf(a)); }
});
test('programas diferentes lado a lado continuam separados', () => {
  for (const [a, b] of [
    ['C:\\Adobe\\Adobe After Effects 2024\\Support Files\\AfterFX.exe', 'C:\\Adobe\\Adobe After Effects 2025\\Support Files\\AfterFX.exe'],
    ['C:\\Python311\\pythonw.exe', 'C:\\Python312\\pythonw.exe'],
    ['C:\\Blender Foundation\\Blender 4.1\\blender.exe', 'C:\\Blender Foundation\\Blender 4.2\\blender.exe'],
    ['D:\\portatil\\blender-4.1.0-windows-x64\\blender.exe', 'D:\\portatil\\blender-4.2.0-windows-x64\\blender.exe'],
    ['C:\\JetBrains\\IntelliJ IDEA 2023.1.2\\bin\\idea64.exe', 'C:\\JetBrains\\IntelliJ IDEA 2024.1.2\\bin\\idea64.exe'],
    ['C:\\Unity\\Editor\\2021.3.1f1\\Editor\\Unity.exe', 'C:\\Unity\\Editor\\2022.3.1f1\\Editor\\Unity.exe'],
    ['C:\\Program Files\\WindowsApps\\PSF.Python.3.11_3.11.2544.0_x64__q\\pythonw.exe', 'C:\\Program Files\\WindowsApps\\PSF.Python.3.12_3.12.10.0_x64__q\\pythonw.exe'],
    [X + 'Discord\\app-1.0.9123\\Discord.exe', X + 'DiscordPTB\\app-1.0.9123\\DiscordPTB.exe'],
    ['C:\\x\\app-1.2.3\\a-1.0.0.exe', 'C:\\x\\app-1.2.3\\a-2.0.0.exe'],
  ]) assert.notEqual(c.idOf(a), c.idOf(b), a);
});
test('atualizou: soma no mesmo item e guarda o caminho novo', () => {
  const d = fresh(), v1 = X + 'Discord\\app-1.0.9123\\Discord.exe', v2 = X + 'Discord\\app-1.0.9200\\Discord.exe'; c.add(d, v1);
  assert.equal(run(d, now, { path: v1 }).moved, false); const r = run(d, now, { path: v2 });
  assert.equal(r.moved, true); assert.equal(d.apps[0].path, v2); assert.equal(d.apps[0].total, 2); assert.equal(run(d, now, { path: v2 }).moved, false);
  assert.equal(c.add(d, v1), null, 'não entra de novo na lista');
});
test('cor: cada programa ganha a sua, ela não muda com a ordem, e a pessoa pode trocar e voltar', () => {
  const d = fresh(), k = c.dayKey(now); for (let i = 0; i < 4; i++) c.add(d, `C:\\Apps\\p${i}\\p${i}.exe`);
  assert.deepEqual(d.apps.map(c.colorOf), [0, 1, 2, 3]);
  d.days[k] = Object.fromEntries(d.apps.map((a, i) => [a.id, 100 + i * 50])); const cor = (r) => Object.fromEntries(r.apps.map((a) => [a.id, a.color]));
  const antes = cor(c.period(d, 'week', '', now)); d.days[k][d.apps[0].id] = 9999; assert.deepEqual(cor(c.period(d, 'week', '', now)), antes);
  c.recolor(d, d.apps[0].id, 6); assert.equal(cor(c.period(d, 'week', '', now))[d.apps[0].id], 6); c.recolor(d, d.apps[0].id, 99); assert.equal(c.colorOf(d.apps[0]), 0);
  c.remove(d, d.apps[1].id); c.add(d, 'C:\\Apps\\novo\\novo.exe'); assert.equal(c.colorOf(d.apps[3]), 1, 'usa a cor que vagou');
  const b = c.period(d, 'week', '', now).bars.find((x) => x.now); assert.equal(Object.values(b.by).reduce((s, x) => s + x, 0), b.active, 'os pedaços somam o ativo do dia');
});
test('cor: com muitos programas, nunca duas cores automáticas iguais; os menores viram Outros e nada some', () => {
  const d = fresh(), k = c.dayKey(now); for (let i = 0; i < 12; i++) c.add(d, `C:\\Apps\\p${i}\\p${i}.exe`);
  d.days[k] = Object.fromEntries(d.apps.map((a, i) => [a.id, 1000 - i * 10])); const r = c.period(d, 'month', '', now), own = r.apps.filter((a) => !a.other);
  assert.equal(r.apps.length, 12); assert.equal(own.length, 7); assert.equal(new Set(own.map((a) => a.color)).size, 7);
  const menor = d.apps[8]; d.days[k][menor.id] = 5000; c.recolor(d, menor.id, 0); assert.equal(c.period(d, 'month', '', now).apps.find((a) => a.id === menor.id).other, false, 'cor escolhida e tempo grande: aparece');
});
test('cor: arquivo antigo, sem cor guardada, recebe uma sem mexer nos tempos', () => {
  const d = fresh(); d.apps = [{ id: 'c:\\a.exe', path: 'C:\\a.exe', name: 'a', total: 5 }, { id: 'c:\\b.exe', path: 'C:\\b.exe', name: 'b', total: 50 }];
  c.paint(d); assert.deepEqual(d.apps.map((a) => [a.slot, a.total]), [[1, 5], [0, 50]]);
});
test('programs found by themselves: counted only when asked, swept when tiny, and never lost in Others for a color', () => {
  const d = fresh(), at = { idleSec: 0, idleLimit: 60, paused: false, now }, k = c.dayKey(now); c.add(d, 'C:\\m\\meu.exe'); c.add(d, 'C:\\z\\zed.exe', 'Zed', true);
  assert.equal(c.tick(d, { ...at, path: 'C:\\z\\zed.exe', auto: false }).counted, null); assert.equal(c.tick(d, { ...at, path: 'C:\\m\\meu.exe', auto: false }).counted, 'c:\\m\\meu.exe'); assert.equal(c.tick(d, { ...at, path: 'C:\\z\\zed.exe', auto: true, secs: 2 }).counted, 'c:\\z\\zed.exe'); assert.equal(d.apps[1].total, 2);
  assert.deepEqual(c.sweep(d, now), []); assert.deepEqual(c.sweep(d, new Date(2026, 11, 23)), ['c:\\z\\zed.exe']); assert.equal(d.apps.length, 1);
  d.days = {}; for (let i = 0; i < 6; i++) { c.add(d, `C:\\p${i}\\p${i}.exe`, '', true); const a = d.apps[d.apps.length - 1]; a.slot = 0; (d.days[k] ||= {})[a.id] = 5000 - i; }
  const r = c.period(d, 'week', '', now); assert.equal(r.apps.every((a) => !a.other), true); assert.equal(new Set(r.apps.map((a) => a.color)).size, 6);
  const p = c.period(d, 'day', '', now, '2026-12-19'); assert.deepEqual([p.from, p.to, p.prev, p.next, p.now], [k, k, '2026-12-20', '', true]);
});
