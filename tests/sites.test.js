const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const S = require('../src/core/sites');
const CH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ED = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', FF = 'C:\\Program Files\\Mozilla Firefox\\firefox.exe';
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-sites-')), 'sites.json');
const flush = () => new Promise((r) => setImmediate(r));

test('site name only: no path, no search, no www, nothing from browser pages', () => {
  const cases = {
    'exemplo.com/artigo?q=segredo': 'exemplo.com', 'https://www.exemplo.com/a#b': 'exemplo.com', 'http://user:senha@loja.exemplo.com.br:8080/x': 'loja.exemplo.com.br', 'WWW.Exemplo.COM': 'exemplo.com',
    'exemplo.com:8080/x': 'exemplo.com', 'www2.exemplo.org': 'exemplo.org', 'xn--caf-dma.com.br/menu': 'café.com.br', 'https://docs.exemplo.com/d/123/edit': 'docs.exemplo.com',
    'como fazer bolo': '', 'bolo': '', '': '', 'chrome://settings': '', 'edge://newtab/': '', 'about:blank': '', 'file:///C:/Users/x/nota.txt': '', 'view-source:exemplo.com': '',
    'mailto:a@exemplo.com': '', 'javascript:alert(1)': '', 'http://192.168.0.1/admin': '', 'localhost:3000': '', 'http://[::1]/': '', 'exemplo.123': '', 'data:text/html,oi': '',
  };
  for (const [i, o] of Object.entries(cases)) assert.equal(S.domainOf(i), o, i);
  assert.equal(S.isBrowser(CH), true); assert.equal(S.isBrowser(ED), true); assert.equal(S.isBrowser(FF), false); assert.equal(S.isBrowser('C:\\x\\brave.exe'), false);
});

test('counts only active seconds of a normal window, after a reading of that same window', async () => {
  const f = tmp(); let t = 0, reads = 0; const answer = { 1: { kind: 'normal', site: 'exemplo.com' }, 2: { kind: 'private', site: '' }, 3: { kind: 'typing', site: '' } };
  const s = S.createSites({ file: f, now: () => t * 1000, read: (h) => { reads++; return answer[h] || { kind: 'unsure', site: '' }; } });
  const run = async (from, to, hwnd, p = CH, active = true) => { for (t = from; t <= to; t++) { s.beat({ hwnd, path: p, id: 'chrome', active, secs: 1, day: '2026-12-22' }); await flush(); } };
  await run(0, 9, 1); assert.equal(reads, 0, 'off: never reads');
  s.set(true); await run(0, 9, 1); // first second has no reading yet; 1..9 count
  assert.deepEqual(s.day('2026-12-22'), [{ site: 'exemplo.com', secs: 9 }]); assert.equal(reads, 4); // at 0, 3, 6 and 9 seconds
  await run(10, 14, 2); await run(15, 19, 1, CH, false); await run(20, 24, 3); // incognito, idle, typing in the bar
  assert.deepEqual(s.day('2026-12-22'), [{ site: 'exemplo.com', secs: 9 }]); assert.equal(reads, 10);
  answer[1] = { kind: 'normal', site: 'videos.teste' }; await run(25, 29, 1); await run(30, 39, 4, FF);
  assert.deepEqual(s.day('2026-12-22'), [{ site: 'exemplo.com', secs: 9 }, { site: 'videos.teste', secs: 4 }]); assert.equal(reads, 12, 'Firefox is never read');
  s.save(); const disk = JSON.parse(fs.readFileSync(f, 'utf8')); assert.deepEqual(disk.days, { '2026-12-22': { chrome: { 'exemplo.com': 9, 'videos.teste': 4 } } });
  assert.ok(!JSON.stringify(disk).includes('artigo') && !JSON.stringify(disk).includes('segredo'));
});

test('a reading that never returns is asked again after 10 seconds', async () => {
  let t = 0, reads = 0; const s = S.createSites({ file: tmp(), now: () => t * 1000, read: () => { reads++; return new Promise(() => {}); } }); s.set(true);
  for (t = 0; t <= 12; t++) { s.beat({ hwnd: 1, path: ED, id: 'edge', active: true, secs: 1, day: '2026-12-22' }); await flush(); }
  assert.equal(reads, 2); assert.deepEqual(s.day('2026-12-22'), []); // at 0 and at 11 seconds
});

test('browsers added up in the day, skip removes the time, wipe and prune', () => {
  const f = tmp(), s = S.createSites({ file: f, read: () => ({}) });
  s.add('2026-12-22', 'chrome', 'a.com', 60); s.add('2026-12-22', 'chrome', 'b.com', 30); s.add('2026-12-22', 'edge', 'a.com', 15); s.add('2025-01-01', 'chrome', 'a.com', 5); s.add('2025-12-01', 'edge', 'c.com', 7);
  assert.deepEqual(s.day('2026-12-22'), [{ site: 'a.com', secs: 75 }, { site: 'b.com', secs: 30 }]); assert.deepEqual(s.day('2026-12-22', 'edge'), [{ site: 'a.com', secs: 15 }]);
  assert.deepEqual(s.state('2026-12-22').today, { chrome: [{ site: 'a.com', secs: 60 }, { site: 'b.com', secs: 30 }], edge: [{ site: 'a.com', secs: 15 }] });
  s.prune('2026-12-22'); assert.deepEqual(Object.keys(s.data().days).sort(), ['2025-12-01', '2026-12-22']); // 400 days back is 2025-11-17
  assert.equal(s.skip('a.com/x'), false); assert.equal(s.skip('a.com'), true); assert.deepEqual(s.day('2026-12-22'), [{ site: 'b.com', secs: 30 }]); assert.deepEqual(s.state('2026-12-22').skip, ['a.com']);
  s.unskip('a.com'); assert.deepEqual(s.state('2026-12-22').skip, []); s.wipe(); assert.equal(s.has('2026-12-22'), false);
});

test('old or damaged file opens; only valid names and numbers stay', () => {
  const f = tmp(); assert.deepEqual(S.load(f), { v: 1, on: false, asked: false, skip: [], days: {} }, 'no file: off and not asked');
  fs.writeFileSync(f, JSON.stringify({ on: true, asked: true, skip: ['x.com', 'x.com/a', 5], days: { '2026-12-21': { chrome: { 'ok.com': 61.4, 'ok.com/a?q=1': 9, 'neg.com': -3, 'nan.com': 'x' } }, ontem: { chrome: { 'a.com': 1 } } } }));
  assert.deepEqual(S.load(f), { v: 1, on: true, asked: true, skip: ['x.com'], days: { '2026-12-21': { chrome: { 'ok.com': 61 } } } });
  fs.writeFileSync(f, '{quebrado'); fs.writeFileSync(f + '.bak', JSON.stringify({ on: true, days: {} })); assert.equal(S.load(f).on, true, 'falls back to the backup');
});
