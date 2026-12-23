// Part of the self-test: Games in the Summary, the daily limit and the cover. Made-up data and a made-up Steam folder inside the test folder only.
const fs = require('fs'), path = require('path');
module.exports = async function jogos({ win, actions, line, data, js, shot, click, check, wait, told, goals, opens }) {
  const clock = require('./core/clock'), D = require('./core/day'), kinds = require('./core/kinds'), track = require('./core/track'), { nativeImage } = require('electron'), d = data(), DATA = process.env.TIKKO_DATA;
  const redraw = async () => { win().webContents.send('state', await actions.state()); await wait(450); };
  const text = async (sel) => String(await js(`(document.querySelector(${JSON.stringify(sel)}) || {}).innerText || ''`)).replace(/\s+/g, ' ').trim(), go = async (p) => { await click(`nav [data-page=${p}]`); await wait(450); };
  const size = async (w, h) => { const b = win().getBounds(); win().setBounds({ ...b, width: w + 48, height: h + 48 }); await wait(500); };
  const fits = () => js(`document.querySelector('#form').scrollWidth <= document.querySelector('#form').clientWidth && [...document.querySelectorAll('#page .n, #page .stats b, #when, #page .row .t')].every((e) => e.scrollWidth <= e.clientWidth + 1)`);
  const real = { foreground: track.foreground, idleSeconds: track.idleSeconds }; track.foreground = () => ({ pid: 0, path: '' }); track.idleSeconds = () => 0; // nothing of this PC is counted during the test
  await actions.set({ key: 'lang', value: 'pt' }); await size(960, 760);

  // A made-up Steam folder: two games with their manifests, and a cover only for the first one.
  const steam = path.join(DATA, 't81-steam'), lib = path.join(steam, 'steamapps'), put = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); };
  const P = { je: path.join(lib, 'common', 'Jogo Exemplo', 'JogoExemplo.exe'), co: path.join(lib, 'common', 'Corrida Teste', 'bin', 'Corrida.exe'), ml: process.execPath, ae: 'C:\\Program Files\\Adobe\\Adobe After Effects 2025\\Support Files\\AfterFX.exe', ch: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' };
  put(path.join(lib, 'appmanifest_9001.acf'), '"AppState"\n{\n\t"appid"\t\t"9001"\n\t"name"\t\t"Jogo Exemplo"\n\t"installdir"\t\t"Jogo Exemplo"\n}\n');
  put(path.join(lib, 'appmanifest_9002.acf'), '"AppState"\n{\n\t"appid"\t\t"9002"\n\t"name"\t\t"Corrida Teste"\n\t"installdir"\t\t"Corrida Teste"\n}\n');
  { const W = 120, H = 180, px = Buffer.alloc(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, band = y > 112 && y < 136; px[i] = band ? 235 : 120 + Math.floor(y / 3); px[i + 1] = band ? 235 : 40 + x; px[i + 2] = band ? 235 : 70; px[i + 3] = 255; }
    put(path.join(steam, 'appcache', 'librarycache', '9001', 'c0ffee', 'library_600x900.jpg'), nativeImage.createFromBitmap(px, { width: W, height: H }).toJPEG(85)); }

  // 1. Only a work program: no "Games" in the Summary.
  line.wipe(); d.apps.length = 0; d.skip = []; for (const b of clock.BOXES) d[b] = {}; d.hit = null; told.length = 0;
  const now = new Date(), K = (n) => clock.dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n)), at0 = (n) => +new Date(now.getFullYear(), now.getMonth(), now.getDate() - n), id = (p) => clock.idOf(p);
  clock.add(d, P.ae, 'After Effects', true); d.days[K(1)] = { [id(P.ae)]: 10000 }; d.apps[0].total = 10000;
  await redraw(); await go('resumo'); await click('[data-act=sumKind][data-k=month]'); await wait(500);
  check('jogos: sem jogo contado, não aparece a opção Jogos', await js(`!!document.querySelector('[data-act=group][data-k=kind]') && !document.querySelector('[data-act=group][data-k=game]')`), await text('.thead'));

  // 2. Made up by hand. Day before yesterday: Jogo Exemplo 9:10 to 10:00, Chrome 5 min, back 10:05 to 10:45, idle in front 10:45 to 10:50 (one session of 1h 35min); Corrida Teste 11:00 to 11:20.
  //    Yesterday: Jogo Exemplo 19:50 to 21:30 (1h 40min, the longest), break of 30 min, 22:00 to 22:30; Mundo Livre 14:00 to 14:40; After Effects 15:00 for 10000 s. 40 days ago: 10 h of Jogo Exemplo, before the timeline.
  for (const [p, name] of [[P.je, kinds.nameOf(P.je, { kind: 'game' })], [P.co, kinds.nameOf(P.co, { kind: 'game' })], [P.ml, 'Mundo Livre']]) clock.add(d, p, name, true);
  const app = (p) => d.apps.find((a) => a.id === id(p)); app(P.ml).kind = 'game';
  const H = (h, m = 0) => (h * 3600 + m * 60) * 1000, seg = (n, h1, m1, h2, m2, p, st = D.USE) => line.add(at0(n) + H(h1, m1), at0(n) + H(h2, m2), st, id(p));
  seg(2, 9, 10, 10, 0, P.je); seg(2, 10, 0, 10, 5, P.ch); seg(2, 10, 5, 10, 45, P.je); seg(2, 10, 45, 10, 50, P.je, D.IDLE); seg(2, 11, 0, 11, 20, P.co);
  seg(1, 14, 0, 14, 40, P.ml); line.add(at0(1) + H(15), at0(1) + H(15) + 10000e3, D.USE, id(P.ae)); seg(1, 19, 50, 21, 30, P.je); seg(1, 22, 0, 22, 30, P.je);
  d.days[K(2)] = { [id(P.je)]: 5400, [id(P.co)]: 1200 }; d.idleDays[K(2)] = { [id(P.je)]: 300 }; d.days[K(1)] = { [id(P.je)]: 7800, [id(P.ml)]: 2400, [id(P.ae)]: 10000 }; d.days[K(40)] = { [id(P.je)]: 36000 };
  Object.assign(app(P.je), { total: 49200, idle: 300 }); app(P.co).total = 1200; app(P.ml).total = 2400; clock.paint(d);
  check('jogos: jogo da Steam reconhecido, com o nome do manifesto', kinds.createKinds({ list: () => new Set() })(P.je) === 'game' && app(P.je).name === 'Jogo Exemplo' && app(P.co).name === 'Corrida Teste', `${app(P.je).name} / ${app(P.co).name}`);
  await redraw(); await go('hoje'); await go('resumo'); await click('[data-act=sumKind][data-k=month]'); await wait(500);

  // 3. First time, goal 1: "how much did I play this month and what was my longest session?" Summary, Month, Games.
  const month = K(1).slice(0, 7) === K(0).slice(0, 7) && K(2).slice(0, 7) === K(0).slice(0, 7);
  check('jogos: aparece a opção Jogos ao lado de Programas e Categorias', /Programas Categorias Jogos/.test(await text('.thead .seg')), await text('.thead .seg'));
  await click('[data-act=group][data-k=game]'); await wait(900);
  const stats = await text('.stats.jogos');
  if (month) check('jogos, mês: jogado 4h 45min, sessão mais longa 1h 40min, média 57min, mais joga às 20h', stats === 'Jogado 4h 45min Sessão mais longa 1h 40min Média por sessão 57min Mais joga às 20h', stats);
  else check('jogos, mês: (os dias inventados caíram em outro mês, conferido só o formato)', /Jogado .+ Sessão mais longa/.test(stats), stats);
  const rows = await js(`[...document.querySelectorAll('.thead.arrow + .card .row')].map((r) => r.querySelector('.t').textContent + ' | ' + r.querySelector('.s').textContent + ' | ' + r.querySelector('.nums').innerText.split(/\\s+/).join(' '))`);
  if (month) check('jogos, mês: lista com o maior no topo, ativo, ocioso, total e desde o início', JSON.stringify(rows) === JSON.stringify(['Jogo Exemplo | Desde o início: 13h 45min | 3h 40min 5min 3h 45min', 'Mundo Livre | Desde o início: 40min | 40min 0min 40min', 'Corrida Teste | Desde o início: 20min | 20min 0min 20min']), rows.join(' / '));
  const longest = `Sessão mais longa: Jogo Exemplo, ${new Date(at0(1)).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')}, das 19:50 às 21:30.`;
  check('jogos: diz quando foi a sessão mais longa', (await text('#page .card + .note')).startsWith(longest), await text('#page .card + .note'));
  check('jogos: só os jogos no gráfico, After Effects fora', !(await text('#page')).includes('After Effects'));
  check('jogos: capa da Steam no primeiro, ícone do programa no segundo, inicial no terceiro', await js(`(() => { const c = [...document.querySelectorAll('.capa')]; return c.length === 3 && /^data:image\\/jpeg/.test(c[0].querySelector('img').src) && !!c[1].querySelector('img.i') && c[2].textContent === 'C'; })()`), await js(`[...document.querySelectorAll('.capa')].map((c) => c.innerHTML.slice(0, 40)).join(' | ')`));
  { const bg = (q) => js(`[...document.querySelectorAll(${JSON.stringify(q)})].map((e) => getComputedStyle(e).backgroundColor)`), list = await bg('.thead.arrow + .card .cor i'), bars = await bg('.chart .bar i');
    check('jogos: cada jogo com uma cor, a mesma na lista e no gráfico, ocioso em cinza', list.length === 3 && new Set(list).size === 3 && list.every((c) => bars.includes(c)) && new Set(bars).size === list.length + 1, `${list.join(' ')} / ${bars.join(' ')}`); }
  await js(`document.querySelector('#form').scrollTo(0, 0)`); await shot('j01-jogos-mes');
  { const i = await js(`G.bars.findIndex((b) => b.date === ${JSON.stringify(K(1))})`); await js(`document.querySelectorAll('.col')[${i}].dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))`); await wait(300);
    const tip = await text('.chart .tip'); check('jogos: mouse na barra de ontem mostra cada jogo e os números', /Jogo Exemplo 2h 10min/.test(tip) && /Mundo Livre 40min/.test(tip) && /Total 2h 50min/.test(tip) && !/After/.test(tip), tip); await shot('j02-jogos-dica'); await js(`document.querySelector('.chart .tip').hidden = true`); }
  { const ws = clock.dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay())), want = (K(1) >= ws ? 7800 + 2400 : 0) + (K(2) >= ws ? 5400 + 300 + 1200 : 0), hm = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`; };
    await click('[data-act=sumKind][data-k=week]'); await wait(800); const st = await text('.stats.jogos');
    check('jogos, semana: soma só os dias desta semana (' + (want ? hm(want) : 'nenhum') + ')', want ? st.startsWith('Jogado ' + hm(want)) : /Nenhum jogo neste período/.test(await text('#page')), st || await text('#page .none')); await shot('j03-jogos-semana'); }
  await click('[data-act=sumKind][data-k=year]'); await wait(800);
  check('jogos, ano: conta as 10 h de antes da linha do tempo e diz desde quando há sessões', /começou em/.test(await text('#page')) && (K(40).slice(0, 4) !== K(0).slice(0, 4) || /Desde o início: 13h 45min \| 13h 40min/.test((await js(`[...document.querySelectorAll('.thead.arrow + .card .row')].map((r) => r.querySelector('.s').textContent + ' | ' + r.querySelector('.nums').innerText.split(/\\s+/).join(' '))`))[0])), await text('#page .card + .note')); await shot('j04-jogos-ano');
  await click('[data-act=sumKind][data-k=month]'); await wait(800);

  // 4. Goal 2: "warn me if I play this game for more than 2 hours". Click the game, pick 2h.
  await click('.thead.arrow + .card .row[data-act=app]'); await wait(600);
  check('jogos: a folha do jogo mostra Limite por dia, sem Meta', await js(`!!document.querySelector('#sheet [data-limitof]') && !document.querySelector('#sheet [data-goalof]')`) && /Avisa 10 minutos antes e quando chegar/.test(await text('#sheet')), await text('#sheet .card + .card') || await text('#sheet')); await shot('j05-folha-limite');
  await js(`(() => { const s = document.querySelector('[data-limitof]'); s.value = '120'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await wait(700);
  check('jogos: limite de 2h guardado no arquivo', app(P.je).limit === 120 && JSON.parse(fs.readFileSync(path.join(DATA, 'tikko.json'), 'utf8')).apps.find((a) => a.id === id(P.je)).limit === 120 && await js(`document.querySelector('[data-limitof]').value === '120'`)); await shot('j06-limite-2h'); await js(`closeSheet(); 0`); await wait(300);
  const n0 = told.length, play = (s) => { d.days[K(0)] = { ...(d.days[K(0)] || {}), [id(P.je)]: s }; goals(); return told.slice(n0).map((t) => `${t.title}: ${t.body}`); };
  check('jogos: 1h 49min 59s, nenhum aviso', play(6599).length === 0);
  check('jogos: 1h 50min, aviso de 10 minutos', JSON.stringify(play(6600)) === JSON.stringify(['Faltam 10 minutos: Jogo Exemplo: o limite de hoje é 2h.']), play(6600).join(' / '));
  check('jogos: 2h, aviso de limite, uma vez só', JSON.stringify(play(7200)) === JSON.stringify(['Faltam 10 minutos: Jogo Exemplo: o limite de hoje é 2h.', 'Limite do dia: Jogo Exemplo: você jogou 2h hoje.']) && play(9000).length === 2, play(9000).join(' / '));
  check('jogos: aviso não fecha nada, o jogo continua contando', d.apps.some((a) => a.id === id(P.je)) && !d.skip.length);
  await redraw(); await go('hoje'); await wait(400);
  check('jogos: Hoje mostra que passou do limite', /Jogo Exemplo Jogo · Passou do limite: 2h/.test(await text('#page')), await text('#page .card:last-of-type')); await shot('j07-hoje-limite');

  // 5. English, the notice too, and the small window.
  await actions.set({ key: 'lang', value: 'en' }); d.hit = null; told.length = 0; d.days[K(0)][id(P.je)] = 6600; goals(); d.days[K(0)][id(P.je)] = 9000;
  check('jogos, inglês: aviso de 10 minutos', told.length === 1 && told[0].title === '10 minutes left' && told[0].body === "Jogo Exemplo: today's limit is 2h.", JSON.stringify(told));
  await go('resumo'); await click('[data-act=sumKind][data-k=month]'); await wait(800);
  if (month) check('jogos, inglês, mês: 4h 45min mais as 2h 30min de hoje', (await text('.stats.jogos')).startsWith('Played 7h 15min Longest session 1h 40min Average session 57min Plays most at 8 PM') && /Games/.test(await text('.thead .seg')), await text('.stats.jogos'));
  check('jogos, inglês: nada sem tradução', !/undefined|NaN|null|Jogado|Sessão|Limite/.test(await text('#page')), await text('#page')); await shot('j08-en-jogos-mes');
  await click('.thead.arrow + .card .row[data-act=app]'); await wait(600); await shot('j09-en-folha-limite'); await js(`closeSheet(); 0`); await wait(300);
  await size(640, 560); await js(`document.querySelector('#form').scrollTo(0, 0)`); check('jogos, inglês, janela pequena: cabe', await fits()); await shot('j10-en-pequena');
  await js(`document.querySelector('#form').scrollTo(0, 99999)`); await shot('j11-en-pequena-lista');
  await actions.set({ key: 'lang', value: 'pt' }); await wait(800); await js(`document.querySelector('#form').scrollTo(0, 0)`); check('jogos, janela pequena: cabe', await fits()); await shot('j12-pequena');
  await js(`document.querySelector('#form').scrollTo(0, 99999)`); await shot('j13-pequena-lista');
  await click('.thead.arrow + .card .row[data-act=app]'); await wait(600); await shot('j14-pequena-folha'); await js(`closeSheet(); 0`);

  // 6. The game open for 2h46 with a chat in front most of the time: the same number Discord shows. Tikko opened long after the game.
  await size(960, 760); d.hit = null; app(P.je).limit = 0; let born = Date.now() - (2 * 3600 + 46 * 60 + 40) * 1000; opens(() => (born ? [{ id: id(P.je), use: [{ pid: 9, born }] }] : [])); await wait(6500); await go('hoje'); await wait(1300);
  const left = Math.floor((Date.now() - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 1000), op = () => (d.openDays[K(0)] || {})[id(P.je)] || 0;
  check('jogo aberto: diz há quanto tempo, como o Discord', /Jogo Exemplo Jogo · Aberto há 2:4[67]:\d\d/.test(await text('#page')), await text('#page .thead.arrow + .card')); await shot('j15-hoje-aberto');
  check('jogo aberto: conta desde que ele abriu, antes do Tikko', Math.abs(op() - Math.min(left, 9999)) <= 15, `${op()} s`);
  { const u = d.days[K(0)][id(P.je)]; await wait(6000); check('jogo aberto atrás de outra janela: o aberto anda, o em uso não', d.days[K(0)][id(P.je)] === u && op() >= Math.min(left, 9999) + 4, `${op()}`); }
  await go('resumo'); await click('[data-act=sumKind][data-k=week]'); await wait(700); await click('[data-act=group][data-k=app]'); await wait(400); check('jogo aberto: a lista da semana mostra', /Jogo aberto: \d/.test(await text('#page')), await text('#page')); await shot('j16-semana-aberto');
  await click('[data-act=group][data-k=game]'); await wait(700); check('jogo aberto: a página Jogos mostra', /Jogo aberto/.test(await text('.stats.jogos')) && await fits(), await text('.stats.jogos')); await shot('j17-jogos-aberto');
  await click('.thead.arrow + .card .row[data-act=app]'); await wait(600); check('jogo aberto: a janela do jogo explica', /Desde que ele abriu, mesmo com outra janela na frente/.test(await text('#sheet'))); await shot('j18-folha-aberto'); await js(`closeSheet(); 0`); await wait(300);
  // Going back and forth between the game and Tikko: each second goes to the one in front, never to the other.
  { const front = (a) => { track.foreground = () => a; }, game = { pid: 77, path: P.je, hwnd: 5 }, own = { pid: process.pid, path: process.execPath, hwnd: 6 }, T = clock.idOf(process.execPath), n = (x) => (d.days[K(0)] || {})[x] || 0; await go('hoje'); d.apps = d.apps.filter((a) => a.id !== T || a.name === 'Mundo Livre');
    for (let k = 0; k < 3; k++) {
      front(game); await wait(1300); let t = n(T), j = n(id(P.je)); await wait(3000); check(`troca ${k + 1}: com o jogo na frente conta o jogo, e o Tikko não`, n(id(P.je)) - j >= 2 && n(T) === t && /Jogo Exemplo/.test(await text('#status')), await text('#status'));
      front(own); await wait(1300); t = n(T); j = n(id(P.je)); const o = op(); await wait(6000); check(`troca ${k + 1}: com o Tikko na frente conta o Tikko, e o jogo não`, n(T) - t >= 4 && n(id(P.je)) === j && !/Jogo Exemplo/.test(await text('#status')), await text('#status')); check(`troca ${k + 1}: o jogo aberto continua andando`, op() > o); }
    await shot('j19-olhando-o-tikko'); front({ pid: 0, path: '' }); }
  born = 0; await wait(6500); check('jogo fechado: vira "Aberto hoje"', /Aberto hoje: \d/.test(await text('#page')), await text('#page .thead.arrow + .card')); { const u = op(); await wait(5500); check('jogo fechado: o tempo aberto para', op() === u); } opens(() => []);

  Object.assign(track, real);
};
