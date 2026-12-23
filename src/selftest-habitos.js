// Part of the self-test: this week against the last one, days in a row on the goal, and the year in review. Made-up data only.
// Expected numbers come from the table below, worked out by hand; the comments give them for a Tuesday.
const fs = require('fs'), path = require('path');
module.exports = async function habitos({ win, actions, line, data, dir, js, shot, click, check, wait }) {
  const clock = require('./core/clock'), D = require('./core/day'), track = require('./core/track'), kinds = require('./core/kinds'), d = data(), now = new Date(), key = clock.dayKey(now);
  const text = (sel) => js(`((document.querySelector(${JSON.stringify(sel)}) || {}).innerText || '').replace(/\\s+/g, ' ').trim()`), go = async (p) => { await click(`nav [data-page=${p}]`); await wait(400); };
  const redraw = async () => { win().webContents.send('state', await actions.state()); await wait(600); };
  const hm = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`; };
  const real = { foreground: track.foreground, idleSeconds: track.idleSeconds }; track.foreground = () => ({ pid: 0, path: '' }); track.idleSeconds = () => 9999; // nothing in front: the clock adds no use
  const size = (w, h) => { const b = win().getBounds(); win().setBounds({ ...b, width: w, height: h }); };
  const fits = () => js(`document.querySelector('#form').scrollWidth <= document.querySelector('#form').clientWidth && [...document.querySelectorAll('.vs > b, .vsb em, .rbig b, .rt .h, #streak, .retroIn .t, .sumbar .btn')].every((e) => e.scrollWidth <= e.clientWidth + 1)`);
  await actions.set({ key: 'lang', value: 'pt' }); size(1008, 808); if (d.config.paused) await actions.pause(); await wait(2500); // after the first beat: the daily tidy-up has run and will not sweep the made-up programs

  // Made-up data. AE: seconds of After Effects o days ago. o = 3 is a day without the PC.
  line.prune('9999-99'); d.apps.length = 0; d.skip = []; for (const b of clock.BOXES) d[b] = {}; d.config.auto = true; d.config.goal = 0; d.config.goalLog = []; d.config.retroSeen = 0;
  const P = { ae: 'C:\\Program Files\\Adobe\\Adobe After Effects 2025\\Support Files\\AfterFX.exe', ch: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', dc: 'C:\\Users\\x\\AppData\\Local\\Discord\\app-1.0.9182\\Discord.exe', game: 'D:\\SteamLibrary\\steamapps\\common\\Jogo Exemplo\\jogo.exe' };
  for (const [k, p] of Object.entries(P)) clock.add(d, p, { ae: 'After Effects', ch: 'Google Chrome', dc: 'Discord', game: 'Jogo Exemplo' }[k], true);
  const [AE, CH, DC, GM] = ['ae', 'ch', 'dc', 'game'].map((k) => clock.idOf(P[k])), ago = (o) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - o), K = (o) => clock.dayKey(ago(o));
  const T = { 0: 2400, 1: 7200, 2: 7200, 4: 4200, 5: 1800, 6: 5400, 7: 10800 }; for (let o = 8; o <= 13; o++) T[o] = 5400; for (let o = 14; o <= 20; o++) T[o] = 3600;
  for (const [o, s] of Object.entries(T)) d.days[K(+o)] = { [AE]: s };
  const seg = (o, s, e) => line.add(+ago(o) + s * 1000, +ago(o) + e * 1000, D.USE, AE);
  seg(7, 0, 3600); seg(7, 79200, 86400); seg(0, 600, 3000); // same day last week: 1h after midnight and 2h at night; today 40min after midnight
  const totals = () => { for (const a of d.apps) for (const [f, bs] of [['total', [d.days, d.months]], ['idle', [d.idleDays, d.idleMonths]]]) a[f] = bs.flatMap((b) => Object.values(b)).reduce((s, c) => s + (c[a.id] || 0), 0); clock.paint(d); }; totals();
  check('habitos: jogo reconhecido para o ano', kinds.kindOf(P.game) === 'game' && kinds.kindOf(P.ae) === 'work');

  // 1. This week against the last one, up to the same moment.
  const n = now.getDay(), sec = D.secOf(now), t = (o) => T[o] || 0, sum = (a, b) => { let x = 0; for (let o = a; o <= b; o++) x += t(o); return x; };
  const cur = t(0) + sum(1, n), prev = sum(8, 7 + n) + Math.min(sec, 3600) + Math.max(0, sec - 79200); // Tuesday: 2h + 2h + 40min = 4h40 against 1h30 + 1h30 + 1h = 4h
  const say = (c, p, last) => { const x = c - p; return Math.abs(x) < 600 ? `Quase igual à semana ${last}` : `${hm(Math.abs(x))} a ${x > 0 ? 'mais' : 'menos'} que na semana ${last}`; };
  await go('hoje'); await redraw(); await go('resumo'); await click('[data-act=sumKind][data-k=week]'); await wait(700);
  const vs = (await text('.vs')).replace(/\s+/g, ' ');
  check('semana: compara com a semana passada até o mesmo momento', vs.startsWith(say(cur, prev, 'passada')) && vs.includes(`Esta semana ${hm(cur)}`) && vs.includes(`Semana passada ${hm(prev)}`) && /As duas até .+ às \d+:\d\d\./.test(vs), `${vs} | esperado ${say(cur, prev, 'passada')} ${hm(cur)} ${hm(prev)}`);
  if (n === 2) check('terça: 40min a mais (feito à mão)', vs.startsWith('40min a mais que na semana passada') && vs.includes('4h 40min') && vs.includes('4h 00min'), vs);
  check('semana: cabe na tela', await fits()); await shot('h01-semana');
  await js(`document.querySelector('.vs').scrollIntoView({ block: 'center' })`); await shot('h01b-semana-comparacao');
  await click('[data-act=sumGo][data-k=antes]'); await wait(600);
  { const c = sum(n + 1, n + 7), p = sum(n + 8, n + 14), v = (await text('.vs')).replace(/\s+/g, ' '); // Tuesday: 9h10 against 9h00
    check('semana que acabou: inteira contra a anterior', v.startsWith(say(c, p, 'anterior')) && v.includes(hm(c)) && v.includes(hm(p)) && !/As duas/.test(v), `${v} | esperado ${say(c, p, 'anterior')}`); if (n === 2) check('terça: semana passada 10min a mais que a anterior', v.startsWith('10min a mais que na semana anterior'), v); await shot('h02-semana-anterior'); }
  await click('[data-act=sumGo][data-k=antes]'); await wait(500); await click('[data-act=sumGo][data-k=antes]'); await wait(500);
  check('primeira semana com dados: não mostra comparação', !(await js(`!!document.querySelector('.vs')`)) && /Em uso|PC ligado/.test(await text('#page')), await text('#when')); await shot('h03-primeira-semana');

  // 2. Days in a row on the goal. Goal of 1h set a month ago: yesterday 2h, 2 days ago 2h, 3 days ago no PC, 4 days ago 1h10, 5 days ago 30min (ends it). Today 40min: not yet.
  d.config.goal = 60; d.config.goalLog = [['', 0, 'all'], [K(30), 60, 'all']]; await go('hoje'); await redraw();
  check('sequência: 3 dias, e dia sem PC não quebra', (await text('#streak')) === '3 dias seguidos na meta. Dia sem usar o PC não quebra.', await text('#streak')); await js(`document.querySelector('.goal').scrollIntoView({ block: 'center' })`); await shot('h04-sequencia');
  d.days[key][AE] = 4000; await wait(3000); check('bateu a meta hoje: vira 4 na hora', (await text('#streak')).startsWith('4 dias seguidos'), await text('#streak')); await shot('h05-sequencia-hoje');
  await actions.set({ key: 'goal', value: 120 }); await wait(900);
  check('meta mudou para 2h hoje: os dias antes seguem com 1h, hoje ainda não', (await text('#streak')).startsWith('3 dias seguidos') && JSON.stringify(d.config.goalLog.slice(-2)) === JSON.stringify([[K(30), 60, 'all'], [key, 120, 'all']]), `${await text('#streak')} ${JSON.stringify(d.config.goalLog)}`);
  await actions.set({ key: 'goal', value: 0 }); await wait(700); check('sem meta: sem sequência', !(await js(`!!document.querySelector('#streak')`))); await actions.set({ key: 'goal', value: 60 }); await wait(700);

  // A year that ended, with its first months merged (totals only): 100h + 20h of game in January, 50h in February, then a few days.
  Object.assign(d.months, { '2025-01': { [AE]: 360000, [GM]: 72000 }, '2025-02': { [AE]: 180000 } }); d.idleMonths['2025-01'] = { [AE]: 36000 };
  Object.assign(d.days, { '2025-11-03': { [AE]: 28800, [CH]: 7200 }, '2025-11-04': { [GM]: 21600 }, '2025-12-24': { [GM]: 32400 }, '2025-12-25': { [DC]: 3600 }, [`${now.getFullYear()}-03-10`]: { [AE]: 18000, [CH]: 3600, [GM]: 5400 } });
  totals();
  // 3. The year in review. On Today only in December and January; in the Summary at any time.
  const y = now.getFullYear(), shown = now.getMonth() === 11 ? y : now.getMonth() === 0 ? y - 1 : 0;
  await go('hoje'); await redraw(); await wait(500);
  if (shown) {
    check('dezembro/janeiro: Hoje convida para a retrospectiva', (await text('.retroAsk')).includes(`Seu ${shown} no Tikko`), await text('.retroAsk')); await js(`document.querySelector('.retroAsk').scrollIntoView({ block: 'center' })`); await shot('h06-hoje-convite');
    await click('.retroAsk [data-act=retroOpen]'); await wait(900); check('o convite abre a retrospectiva e não volta mais', !!(await js(`!!document.querySelector('.retro')`)) && d.config.retroSeen === shown, String(d.config.retroSeen)); await shot('h07-retro-' + shown);
    await go('hoje'); await redraw(); check('depois de visto, o convite some', !(await js(`!!document.querySelector('.retroAsk')`)));
  } else check('fora de dezembro e janeiro: sem convite no Hoje', !(await js(`!!document.querySelector('.retroAsk')`)));
  await go('resumo'); await click('[data-act=retroOff]'); await wait(300); await click('[data-act=sumKind][data-k=year]'); await wait(600); while ((await text('#when')) !== '2025' && await js(`!document.querySelector('[data-act=sumGo][data-k=antes]').disabled`)) { await click('[data-act=sumGo][data-k=antes]'); await wait(500); }
  check('ano de 2025 no Resumo tem a entrada da retrospectiva', (await text('.retroIn')).includes('Retrospectiva de 2025'), await text('#when')); await shot('h08-ano-entrada');
  await click('.retroIn'); await wait(900);
  { const r = (await text('.retro')).replace(/\s+/g, ' ');
    // 100h + 20h + 50h + 8h + 2h + 6h + 9h + 1h = 196h. After Effects 158h; the game 35h; longest day 3 Nov with 10h; busiest month January with 120h.
    check('retrospectiva 2025: números feitos à mão', /Seu 2025/.test(r) && /196 horas usando o PC/.test(r) && /Programa mais usado (\S )?After Effects 158h/.test(r) && /Jogo mais jogado (\S )?Jogo Exemplo 35h/.test(r) && /Dia mais longo 3 de novembro 10h 00min/.test(r) && /Mês mais cheio Janeiro 120h/.test(r), r);
    check('categorias: trabalho 158h, jogo 35h, internet 2h, conversa 1h', /Trabalho 158h/.test(r) && /Jogo 35h/.test(r) && /Internet 2h/.test(r) && /Conversa 1h/.test(r), r);
    check('meses juntados: diz que ficou só o total, e não conta dias', /Até fevereiro de 2025, ficou só o total de cada mês/.test(r) && !/em \d+ dias/.test(r), r);
    check('gráfico do ano: 12 barras empilhadas por programa', (await js(`document.querySelectorAll('.retro .col').length`)) === 12 && (await js(`document.querySelectorAll('.retro .col')[0].querySelectorAll('.bar i').length`)) >= 3); }
  await js(`document.querySelectorAll('.retro .col')[0].dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))`); await wait(300);
  check('passar o mouse no mês mostra os números', /janeiro de 2025.*After Effects.*100h 00min.*Ociosos?.*10h 00min/s.test(await text('.retro .chart .tip')), (await text('.retro .chart .tip')).replace(/\s+/g, ' ')); await shot('h09-retro-2025'); await js(`document.querySelector('.retro .chart .tip').hidden = true; document.querySelector('#form').scrollTo(0, 9999)`); await shot('h10-retro-2025-fim');
  check('retrospectiva cabe na tela', await fits());
  // Save image: in the test there is no save box; the file goes to this test's folder.
  const saved = path.join(dir, 'salvo-Tikko 2025.png'); try { fs.unlinkSync(saved); } catch { /* not there */ }
  await click('[data-act=retroSave]'); for (let i = 0; i < 40 && !fs.existsSync(saved); i++) await wait(250); await wait(400);
  { const b = fs.existsSync(saved) ? fs.readFileSync(saved) : Buffer.alloc(0), w = b.length > 24 ? b.readUInt32BE(16) : 0, h = b.length > 24 ? b.readUInt32BE(20) : 0;
    check('salvar imagem: PNG de 1440 de largura e mais alto que largo', b.subarray(1, 4).toString() === 'PNG' && w === 1440 && h > 900 && h < 8000, `${w}x${h} ${b.length} bytes`);
    check('salvar imagem: avisa onde salvou', /Imagem salva: salvo-Tikko 2025\.png/.test(await text('#toast')), await text('#toast')); }
  await click('[data-act=retroOff]'); await wait(500); check('Voltar sai da retrospectiva', !(await js(`!!document.querySelector('.retro')`)) && !!(await js(`!!document.querySelector('.retroIn')`)));
  await click('.retroIn'); await wait(700); await click('.retro .col[data-bar]'); await wait(600); check('clicar num mês da retrospectiva abre o mês', (await js(`document.querySelector('.seg .on').dataset.k`)) === 'month' && !(await js(`!!document.querySelector('.retro')`)));

  // 4. English and the 640 window, for each screen.
  for (const [lang, w, h, tag] of [['pt', 688, 608, 'pt-640'], ['en', 1008, 808, 'en'], ['en', 688, 608, 'en-640']]) {
    await actions.set({ key: 'lang', value: lang }); size(w, h); await wait(500);
    await go('hoje'); await redraw(); await js(`document.querySelector('.goal').scrollIntoView({ block: 'center' })`); check(`${tag}: Hoje com a sequência cabe`, await fits() && !!(await text('#streak'))); await shot(`h11-${tag}-hoje`);
    await go('resumo'); await js(`per = { kind: 'week', at: '' }; drawSum(); 0`); await wait(600);
    check(`${tag}: semana com comparação cabe`, await fits() && !!(await text('.vs')) && !/undefined|NaN|null/.test(await text('#page')), (await text('.vs')).replace(/\s+/g, ' ')); await shot(`h12-${tag}-semana`); if (lang === 'en') { const v = await text('.vs'); check(`${tag}: frase da comparação em inglês`, /(more than|less than|About the same as) last week/.test(v) && /Both up to .+ at \d+:\d\d (AM|PM)\./.test(v), v); }
    await js(`per = { kind: 'year', at: '2025-06-01' }; drawSum(); 0`); await wait(600); await click('.retroIn'); await wait(800);
    check(`${tag}: retrospectiva cabe e não tem lixo`, await fits() && !/undefined|NaN|null|\{/.test(await text('.retro')), (await text('.retro .rbig')).replace(/\s+/g, ' ')); await shot(`h13-${tag}-retro`); await js(`document.querySelector('#form').scrollTo(0, 9999)`); await shot(`h14-${tag}-retro-fim`); await click('[data-act=retroOff]'); await wait(300);
  }
  await js(`per = { kind: 'year', at: '' }; drawSum(); 0`); await wait(600); await click('.retroIn'); await wait(700); await click('[data-act=retroSave]'); { const f = path.join(dir, `salvo-Tikko ${y}.png`); for (let i = 0; i < 40 && !fs.existsSync(f); i++) await wait(250); await wait(600); check('salvar imagem em inglês, ano atual', fs.existsSync(f) && /Image saved/.test(await text('#toast')), await text('#toast')); }
  Object.assign(track, real); await actions.set({ key: 'lang', value: 'pt' }); size(1008, 808);
};
