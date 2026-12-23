// Part of the self-test: time per site. Made-up browsers and sites only: the reader answers with fixed readings.
const fs = require('fs'), path = require('path');
module.exports = async function sitesTest({ win, actions, data, js, shot, click, check, wait }) {
  const clock = require('./core/clock'), track = require('./core/track'), d = data(), key = clock.dayKey(), real = { foreground: track.foreground, idleSeconds: track.idleSeconds };
  const P = { ch: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ed: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', ff: 'C:\\Program Files\\Mozilla Firefox\\firefox.exe' };
  const FILE = path.join(process.env.TIKKO_DATA, 'sites.json'), disk = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const text = (sel) => js(`(document.querySelector(${JSON.stringify(sel)}) || {}).innerText || ''`), go = async (p) => { await click(`nav [data-page=${p}]`); await wait(350); };
  const redraw = async () => { win().webContents.send('state', await actions.state()); await wait(350); };
  const yes = async () => { await wait(300); await js(`[...document.querySelectorAll('dialog[open] .btn.red')].pop().click()`); await wait(700); };
  const fits = () => js(`document.querySelector('#form').scrollWidth <= document.querySelector('#form').clientWidth && [...document.querySelectorAll('#page .n, dialog[open] .n')].every((e) => e.scrollWidth <= e.clientWidth + 1)`);
  // Made-up readings: what the address bar of each made-up window "shows", already reduced to the site.
  const seen = { 101: { kind: 'normal', site: 'exemplo.com' }, 102: { kind: 'private', site: '' }, 103: { kind: 'typing', site: '' }, 104: { kind: 'normal', site: 'videos.exemplo.org' } }, asked = [];
  const s = actions.sitesTest((h) => { asked.push(h); return Promise.resolve(seen[h] || { kind: 'unsure', site: '' }); });
  await actions.set({ key: 'lang', value: 'pt' }); { const b = win().getBounds(); win().setBounds({ ...b, width: 1008, height: 808 }); }
  for (const p of [P.ch, P.ed, P.ff]) if (!d.apps.some((a) => a.id === clock.idOf(p))) clock.add(d, p, { [P.ch]: 'Google Chrome', [P.ed]: 'Microsoft Edge', [P.ff]: 'Firefox' }[p], true);
  const ch = clock.idOf(P.ch), ed = clock.idOf(P.ed); (d.days[key] ||= {})[ch] = Math.max(1800, d.days[key][ch] || 0); clock.paint(d);
  if (process.env.TIKKO_AUTO === 'demo') { s.set(true); for (const [x, n] of [['videos.exemplo.com', 2710], ['noticias.exemplo.com.br', 1325], ['loja.exemplo.com', 604], ['mapas.exemplo.org', 241]]) s.add(key, ch, x, n); s.save(true); return redraw(); }

  // The real reader starts and answers, also inside the installed package (a window that does not exist: nothing is read).
  { const w = require('./core/sites').workerRead(), r = await Promise.race([w.read(0x7ffffff0), wait(8000).then(() => ({ kind: 'sem resposta' }))]); w.close(); check('sites: o leitor de verdade abre e responde', r.kind !== 'sem resposta' && r.kind !== 'error' && !r.site, JSON.stringify(r)); }
  // 1. Off at first, and one question once the browser was used.
  check('sites: vem desligado e sem arquivo', s.on === false && !fs.existsSync(FILE));
  await go('hoje'); await redraw(); check('sites: pergunta uma vez quem usa Chrome ou Edge', /quanto tempo você passa em cada site/.test(await text('#askSites')), await text('#askSites')); await shot('s01-pergunta');
  await click('[data-act=sitesLater]'); await wait(600); check('sites: "Agora não" some com a pergunta e continua desligado', !(await js(`!!document.querySelector('#askSites')`)) && disk().asked === true && disk().on === false);
  track.foreground = () => ({ pid: 1, path: P.ch, hwnd: 101 }); track.idleSeconds = () => 0; await wait(2500); check('sites: desligado não lê nada', asked.length === 0, String(asked.length));
  await go('ajustes'); await shot('s02-ajustes-desligado'); check('sites: chave nos Ajustes', /Tempo por site/.test(await text('#page'))); await click('[data-act=sitesSet]'); await wait(600); check('sites: a chave liga', s.on === true && disk().on === true);

  // 2. The clock with made-up windows: normal, incognito, typing, idle, Firefox, Edge.
  const chA = () => (d.days[key] || {})[ch] || 0, edA = () => (d.days[key] || {})[ed] || 0, got = (x) => (s.day(key).find((y) => y.site === x) || {}).secs || 0, use = async (hw, p, ms, idle = 0) => { track.foreground = () => ({ pid: 1, path: p, hwnd: hw }); track.idleSeconds = () => idle; await wait(ms); };
  let c0 = chA(); await use(101, P.ch, 6500); const c1 = chA() - c0, e1 = got('exemplo.com');
  check('sites: janela normal conta o site, nunca mais que o navegador', e1 >= 4 && e1 <= 7 && e1 <= c1, `site ${e1} s, Chrome ${c1} s`);
  const n0 = asked.length; await use(102, P.ch, 4000); await use(103, P.ch, 4000); check('sites: anônima e barra sendo digitada não contam', got('exemplo.com') === e1 && s.day(key).length === 1 && asked.length > n0, JSON.stringify(s.day(key)));
  { const app = d.apps.find((x) => x.id === ch); app.kind = 'work'; const e2 = got('exemplo.com'); c0 = chA(); await use(101, P.ch, 3500, 90); delete app.kind; check('sites: ocioso não conta', got('exemplo.com') === e2 && chA() === c0, `${got('exemplo.com') - e2} s`); } // as work, a video in front cannot keep it active
  const n1 = asked.length; await use(105, P.ff, 3000); check('sites: Firefox nunca é lido', asked.length === n1 && !asked.includes(105));
  const e0 = edA(); await use(104, P.ed, 5500); const v = got('videos.exemplo.org'); check('sites: Edge também conta, e só no Edge', v >= 3 && v <= 6 && v <= edA() - e0 && s.day(key, ed).length === 1 && s.day(key, ch).length === 1, `${v} s`);
  await actions.pause(); { const was = JSON.stringify(s.day(key)); await use(101, P.ch, 2500); check('sites: pausado não conta', JSON.stringify(s.day(key)) === was); } await actions.pause();
  track.foreground = () => ({ pid: 0, path: '' }); await wait(1200); s.save(true);
  { const raw = fs.readFileSync(FILE, 'utf8'); check('sites: o arquivo guarda só nome do site e segundos', !/privado|digit|http|\?|\//.test(raw) && Object.keys(disk().days[key]).length === 2, raw.slice(0, 200)); }

  // 3. A made-up day of sites: the browser sheet, the Summary, not recording one, the list and deleting.
  s.wipe(); const L = [['videos.exemplo.com', 2710], ['noticias.exemplo.com.br', 1325], ['loja.exemplo.com', 604], ['mapas.exemplo.org', 241], ['email.exemplo.net', 185], ['banco.exemplo.com', 122], ['receitas.exemplo.com', 95], ['clima.exemplo.org', 61], ['tradutor.exemplo.com', 44], ['wiki.exemplo.org', 30], ['fotos.exemplo.com', 20], ['musica.exemplo.net', 12]];
  for (const [x, n] of L) s.add(key, ch, x, n); s.add(key, ed, 'videos.exemplo.com', 290); s.save(true); await go('hoje'); await redraw();
  await js(`acts.app({ id: ${JSON.stringify(ch)} })`); await wait(600);
  const rows = await js(`[...document.querySelectorAll('#sheet [data-act=siteSkip]')].map((e) => e.innerText.replace(/\\s+/g, ' ').trim())`);
  check('sites: folha do Chrome lista os sites de hoje, maior primeiro', rows.length === 12 && rows[0] === 'V videos.exemplo.com 0:45:10' && rows[11] === 'M musica.exemplo.net 0:00:12', rows.slice(0, 2).join(' | ')); await shot('s03-folha-chrome');
  await js(`document.querySelector('#sheet [data-site="banco.exemplo.com"]').click()`); await wait(500); await shot('s04-nao-contar'); await yes();
  check('sites: não contar tira o tempo e põe na lista', !s.day(key).some((x) => x.site === 'banco.exemplo.com') && disk().skip.includes('banco.exemplo.com') && (await js(`document.querySelectorAll('#sheet [data-act=siteSkip]').length`)) === 11);
  seen[101] = { kind: 'normal', site: 'banco.exemplo.com' }; await js(`closeSheet(); 0`); await use(101, P.ch, 3500); track.foreground = () => ({ pid: 0, path: '' }); check('sites: site da lista não conta mais', !s.day(key).some((x) => x.site === 'banco.exemplo.com'));
  await go('resumo'); await click('[data-act=sumKind][data-k=day]'); await wait(700);
  const top = await js(`[...document.querySelectorAll('#page [data-act=siteSkip]')].map((e) => e.innerText.replace(/\\s+/g, ' ').trim())`);
  check('sites: Resumo do dia soma Chrome e Edge e mostra 8 com "Ver mais 3"', top.length === 8 && top[0] === 'V videos.exemplo.com 50min' && top[1] === 'N noticias.exemplo.com.br 22min' && /Ver mais 3/.test(await text('[data-k=sites].more')), `${top[0]} | ${top[1]} | ${await text('[data-k=sites].more')}`);
  await js(`document.querySelector('#form').scrollTo(0, 99999)`); await shot('s05-resumo-dia');
  await go('ajustes'); await shot('s06-ajustes-ligado'); await click('[data-act=sitesSkipOpen]'); await wait(500); await shot('s07-sites-que-nao-contam');
  await click('#sheet [data-act=siteUnskip]'); await wait(500); check('sites: voltar a contar tira da lista', disk().skip.length === 0); await js(`closeSheet(); 0`); await wait(300);
  await click('[data-act=sitesWipe]'); await wait(400); await shot('s08-apagar'); await yes(); check('sites: apagar some com todo o tempo dos sites', !s.has(key) && Object.keys(disk().days).length === 0 && (d.days[key] || {})[ch] > 0);
  await click('[data-act=sitesSet]'); await wait(500); check('sites: desligar para de ler', s.on === false && !s.running());
  await js(`acts.app({ id: ${JSON.stringify(ed)} })`); await wait(500); check('sites: desligado, a folha do Edge mostra a chave', /Tempo por site/.test(await text('#sheet'))); await shot('s09-folha-edge-desligado'); await js(`closeSheet(); 0`);

  // 4. English and the smallest window, with something on every screen.
  s.set(true); for (const [x, n] of L) s.add(key, ch, x, n); s.data().asked = false; s.data().on = false;
  for (const [lang, w, h, tag] of [['pt', 688, 608, 'pt-640'], ['en', 1008, 808, 'en'], ['en', 688, 608, 'en-640']]) {
    await actions.set({ key: 'lang', value: lang }); { const b = win().getBounds(); win().setBounds({ ...b, width: w, height: h }); } await wait(400);
    s.data().on = false; s.data().asked = false; await go('hoje'); await redraw(); check(`sites ${tag}: pergunta cabe`, await fits() && !!(await js(`!!document.querySelector('#askSites')`))); await shot(`s10-${tag}-pergunta`);
    s.data().on = true; await redraw(); await js(`acts.app({ id: ${JSON.stringify(ch)} })`); await wait(500); check(`sites ${tag}: folha cabe`, await fits() && !/undefined|NaN|null/.test(await text('#sheet'))); await shot(`s11-${tag}-folha`); await js(`closeSheet(); 0`);
    await go('resumo'); await click('[data-act=sumKind][data-k=day]'); await wait(600); await js(`document.querySelector('#form').scrollTo(0, 99999)`); check(`sites ${tag}: Resumo do dia cabe`, await fits() && !/undefined|NaN/.test(await text('#page'))); await shot(`s12-${tag}-resumo`);
    await go('ajustes'); check(`sites ${tag}: Ajustes cabe`, await fits()); await shot(`s13-${tag}-ajustes`);
  }
  s.save(true); Object.assign(track, real);
};
