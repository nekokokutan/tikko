// Part of the self-test: focus blocks and the break reminder, on the real clock of the app. Made-up data only.
// Time is moved forward by changing when the phase began, the same thing a sleeping PC does.
const path = require('path');
module.exports = async function foco({ win, bar, actions, data, js, shot, click, check, wait, told, foco }) {
  const track = require('./core/track'), store = require('./core/store'), real = { foreground: track.foreground, idleSeconds: track.idleSeconds }, d = data(), M = 60e3;
  let idle = 0; track.foreground = () => ({ pid: 1, path: 'C:\\Programas de teste\\Editor Exemplo\\editor.exe' }); track.idleSeconds = () => idle;
  const text = (sel) => js(`(document.querySelector(${JSON.stringify(sel)}) || {}).innerText || ''`), flat = async (sel) => (await text(sel)).replace(/\s+/g, ' ');
  const go = async (p) => { await click(`nav [data-page=${p}]`); await wait(400); }, size = async (w, h) => { const b = win().getBounds(); win().setBounds({ ...b, width: w, height: h }); await wait(600); };
  const said = (title) => told.filter((n) => n.title === title), last = () => told[told.length - 1] || {}, secs = (t) => { const [m, s] = t.split(':').map(Number); return m * 60 + s; };
  const barTxt = () => bar().webContents.executeJavaScript(`document.querySelector('#name').textContent + ' ' + document.querySelector('#time').textContent`);
  const fits = () => js(`document.querySelector('#form').scrollWidth <= document.querySelector('#form').clientWidth && [...document.querySelectorAll('#page .clock, #page .btn, #bar .btn, dialog[open] .fplans b, dialog[open] .fplans small, dialog[open] .btn')].every((e) => e.scrollWidth <= e.clientWidth + 1)`);
  const card = () => flat('#focusCard'), has = (sel) => js(`!!document.querySelector(${JSON.stringify(sel)})`);
  await actions.set({ key: 'lang', value: 'pt' }); await size(1008, 808); await go('ajustes'); await go('hoje');

  // 1. First time, with the goal "work 50 minutes and be told to rest 10".
  check('foco: botão Foco ao lado de Pausar, em Hoje', await js(`(document.querySelector('#bar [data-act=focusOpen]') || {}).nextElementSibling?.dataset.act === 'pause'`));
  check('foco: nada ligado de fábrica', d.focus.phase === '' && !(await has('#focusCard')));
  await click('#bar [data-act=focusOpen]'); await wait(600);
  check('foco: folha abre com 50 + 10 já escolhido', await js(`document.querySelector('.fplans .on').dataset.w === '50' && document.querySelector('.fplans .on').dataset.r === '10'`) && (await text('#focusSum')) === '50 min de foco, depois 10 min de pausa. Repete até você encerrar.', await text('#focusSum'));
  await shot('f01-folha');
  await click('#sheet [data-act=focusStart]'); await wait(800); const t0 = d.focus.from;
  check('foco: começou 50/10, seguindo sozinho, folha fechada', d.focus.phase === 'work' && d.focus.work === 50 && d.focus.rest === 10 && d.focus.chain === true && !(await js(`document.querySelector('#sheet').open`)));
  check('foco: cartão com 50:00 grande e o que vem depois', /^(50:00|49:5\d)$/.test(await text('#focusT')) && /Foco de 50 min/.test(await card()) && /Depois, 10 min de pausa/.test(await card()), await card());
  check('foco: botão Foco some enquanto está ligado', !(await has('#bar [data-act=focusOpen]')));
  { const f = store.load(path.join(process.env.TIKKO_DATA, 'tikko.json')).focus; check('foco: gravado; ao reabrir volta igual', f.phase === 'work' && f.from === t0 && f.work === 50 && f.rest === 10, JSON.stringify(f)); }
  await shot('f02-foco');

  // 2. The end of the block, by the clock: 3 seconds to go.
  d.focus.from = Date.now() - (50 * M - 3000); await wait(1300);
  check('foco: conta até o fim', /^0:0[0-3]$/.test(await text('#focusT')) && d.focus.phase === 'work', await text('#focusT'));
  await wait(3000);
  check('foco: no fim, aviso e a pausa começa sozinha', d.focus.phase === 'rest' && !d.focus.wait && said('Hora da pausa').length === 1 && said('Hora da pausa')[0].body === 'Você fez 50 min de foco. Descanse 10 min.', JSON.stringify(last()));
  check('foco: 1 bloco feito hoje', d.focus.done === 1 && /Blocos de foco feitos hoje: 1/.test(await card()), await card());
  check('pausa: 10:00 e o que vem depois', /^(10:00|9:5\d)$/.test(await text('#focusT')) && /Pausa de 10 min/.test(await card()) && /Depois, volta ao foco de 50 min/.test(await card()), await card());
  await shot('f03-pausa');
  await actions.set({ key: 'bar', value: true }); await wait(2000);
  check('barrinha: mostra a pausa e o tempo que falta', /^Pausa (10:00|9:5\d)$/.test(await barTxt()), await barTxt()); await shot('f04-barrinha-pausa', bar());

  // 3. The break ends: the next block starts by itself.
  d.focus.from = Date.now() - 10 * M; await wait(1500);
  check('pausa acaba: aviso e o próximo foco começa sozinho', d.focus.phase === 'work' && said('A pausa acabou').length === 1 && last().body === 'O próximo foco de 50 min já começou.' && d.focus.done === 1, JSON.stringify(last()));
  check('barrinha: mostra o foco', /^Foco (50:00|49:5\d)$/.test(await barTxt()), await barTxt()); await shot('f05-barrinha-foco', bar());

  // 4. Pause and continue.
  await click('#focusCard [data-act=focusHold]'); await wait(700); const held = await text('#focusT'); await wait(2200);
  check('pausar o foco: o tempo para', d.focus.held > 0 && (await text('#focusT')) === held && /Foco pausado/.test(await card()) && /^Foco pausado/.test(await barTxt()), `${held} ${await barTxt()}`);
  await shot('f06-foco-pausado');
  await click('#focusCard [data-act=focusResume]'); await wait(1300);
  { const n = secs(await text('#focusT')), h = secs(held); check('continuar: segue de onde parou', !d.focus.held && h - n >= 0 && h - n <= 2, `${held} -> ${await text('#focusT')}`); }

  // 5. The PC slept through the end of a block: the block counts and the break waits.
  d.focus.from = Date.now() - 55 * M; await wait(1500);
  check('PC suspenso no fim: conta o bloco e a pausa espera', d.focus.phase === 'rest' && d.focus.wait === true && d.focus.done === 2 && last().body === 'Você fez 50 min de foco. Quando quiser, comece a pausa de 10 min no Tikko.', JSON.stringify(last()));
  check('esperando: diz Hora da pausa e mostra Começar a pausa', /Hora da pausa/.test(await card()) && await has('#focusCard .btn.main[data-act=focusGo]') && /^Hora da pausa $/.test(await barTxt()), await card());
  await shot('f07-espera'); await wait(2000); check('esperando: não anda sozinho', d.focus.wait === true && d.focus.phase === 'rest');
  await click('#focusCard [data-act=focusGo]'); await wait(1300);
  check('Começar a pausa: 10 min a partir de agora', d.focus.phase === 'rest' && !d.focus.wait && /^(10:00|9:5\d)$/.test(await text('#focusT')), await text('#focusT'));
  await click('#focusCard [data-act=focusSkip]'); await wait(900);
  check('Voltar ao foco agora', d.focus.phase === 'work' && /^(50:00|49:5\d)$/.test(await text('#focusT')) && d.focus.done === 2);

  // 6. End: asks first in the middle of a block.
  await click('#focusCard [data-act=focusStop]'); await wait(700);
  check('encerrar no meio pergunta antes', await js(`document.querySelector('#alert').open`) && /Encerrar o foco\?/.test(await text('#alert')), await flat('#alert')); await shot('f08-encerrar');
  await js(`document.querySelector('#alert .btn[value=n]').click()`); await wait(500); check('Cancelar mantém o foco', d.focus.phase === 'work');
  await click('#focusCard [data-act=focusStop]'); await wait(700); await js(`document.querySelector('#alert .btn.red').click()`); await wait(900);
  check('encerrar: cartão some, Foco volta, os blocos ficam', d.focus.phase === '' && d.focus.done === 2 && !(await has('#focusCard')) && await has('#bar [data-act=focusOpen]'));
  check('barrinha volta ao normal', !/^(Foco|Pausa|Hora)/.test(await barTxt()), await barTxt());

  // 7. Custom times, and waiting for the person at every phase.
  await click('#bar [data-act=focusOpen]'); await wait(600);
  check('folha mostra os blocos de hoje', /Blocos de foco feitos hoje: 2/.test(await text('#sheet')), await flat('#sheet'));
  await click('.fplans [data-free]'); await wait(400);
  await js(`(() => { for (const [k, v] of [['w', '30'], ['r', '5']]) { const s = document.querySelector('[data-focus=' + k + ']'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } })()`); await wait(400);
  await click('#sheet [data-act=focusChain]'); await wait(400);
  check('livre: 30 + 5, o resumo acompanha e seguir sozinho desliga', (await text('#focusSum')) === '30 min de foco, depois 5 min de pausa. Repete até você encerrar.' && await js(`document.querySelector('#sheet .switch').getAttribute('aria-checked') === 'false'`), await text('#focusSum'));
  await shot('f09-livre');
  await click('#sheet [data-act=focusStart]'); await wait(800);
  check('livre começa com 30/5 e espera você', d.focus.work === 30 && d.focus.rest === 5 && d.focus.chain === false && /Depois, o Tikko espera você/.test(await card()), await card());
  d.focus.from = Date.now() - 30 * M + 500; await wait(1800);
  check('sem seguir sozinho: a pausa espera mesmo na hora certa', d.focus.phase === 'rest' && d.focus.wait && d.focus.done === 3 && last().body === 'Você fez 30 min de foco. Quando quiser, comece a pausa de 5 min no Tikko.', JSON.stringify(last()));
  await click('#focusCard [data-act=focusStop]'); await wait(800); check('encerrar esperando não pergunta', d.focus.phase === '' && !(await js(`document.querySelector('#alert').open`)));
  { const f = store.load(path.join(process.env.TIKKO_DATA, 'tikko.json')).focus; check('a última escolha fica gravada', f.work === 30 && f.rest === 5 && f.chain === false && f.done === 3 && f.phase === '', JSON.stringify(f)); }
  await actions.focus({ op: 'start', work: 50, rest: 10, chain: true }); await actions.focus({ op: 'stop' });

  // 8. Break reminder.
  const r = foco.rest, rests = () => said('Hora de uma pausa curta').length, n0 = rests(), restSel = '[data-change=restAfter]';
  await go('ajustes');
  check('lembrete: em Metas e avisos, desligado de fábrica', d.config.restAfter === 0 && await js(`document.querySelector('${restSel}').value === '0' && document.querySelector('${restSel}').closest('.card').previousElementSibling.textContent === 'Metas e avisos'`));
  r.since = r.seen - 50 * M; await wait(2000); check('lembrete desligado: não avisa', rests() === n0);
  await js(`(() => { const s = document.querySelector('${restSel}'); s.value = '45'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await wait(700);
  check('lembrete: ligado em 45 min', d.config.restAfter === 45 && await js(`document.querySelector('${restSel}').value === '45'`));
  await js(`document.querySelector('${restSel}').scrollIntoView({ block: 'center' })`); await shot('f10-ajustes');
  r.since = r.seen - 46 * M; await wait(1500);
  check('46 min seguidos: um aviso', rests() === n0 + 1 && last().body === 'Você está no PC há 46 min sem parar. Levante, beba água e olhe para longe.', JSON.stringify(last()));
  await wait(2000); check('avisa uma vez só', rests() === n0 + 1);
  foco.full(true); r.since = r.seen - 50 * M; await wait(2500); check('tela cheia: segura o aviso', rests() === n0 + 1 && r.owed === true);
  foco.full(false); r.look = 0; await wait(1500); check('saiu da tela cheia: avisa uma vez', rests() === n0 + 2 && /^Você está no PC há 50 min sem parar/.test(last().body), JSON.stringify(last()));
  await wait(2000); check('...e só uma vez', rests() === n0 + 2); foco.full(null);
  await actions.focus({ op: 'start', work: 50, rest: 10, chain: true }); r.since = r.seen - 60 * M; await wait(2000); check('durante um foco: não avisa', rests() === n0 + 2); await actions.focus({ op: 'stop' });
  idle = 400; r.seen = Date.now() - 400e3; r.since = r.seen - 50 * M; await wait(1300); check('6 min longe: zera sem avisar', r.since === 0 && rests() === n0 + 2);
  idle = 0; await wait(1300); check('voltou: conta do zero', Date.now() - r.since < 5000 && rests() === n0 + 2);

  // 9. Portuguese and English, normal window and the smallest one.
  for (const lang of ['pt', 'en']) for (const [w, h] of [[1008, 808], [688, 608]]) {
    const tag = `f2-${lang}-${w === 688 ? 640 : 'normal'}`; await actions.set({ key: 'lang', value: lang }); await size(w, h); await go('hoje');
    await click('#bar [data-act=focusOpen]'); await wait(600); check(`${tag}: folha cabe`, await fits() && !/undefined|NaN|null|\{/.test(await text('#sheet'))); await shot(tag + '-folha');
    await click('#sheet [data-act=focusStart]'); await wait(900); check(`${tag}: cartão cabe`, await fits() && !/undefined|NaN|null|\{/.test(await card()), await card()); await shot(tag + '-foco');
    d.focus.from = Date.now() - 55 * M; await wait(1500); check(`${tag}: espera cabe`, await fits() && d.focus.wait, await card()); await shot(tag + '-espera');
    if (lang === 'en' && w === 688) { check('inglês: textos do cartão', /Break time/.test(await card()) && /Start the break/.test(await card()) && /Focus blocks done today/.test(await card()), await card()); await shot('f2-en-barrinha', bar()); }
    await actions.focus({ op: 'stop' }); await go('ajustes'); await js(`document.querySelector('${restSel}').scrollIntoView({ block: 'center' })`); check(`${tag}: ajustes cabe`, await fits()); await shot(tag + '-ajustes');
  }
  check('inglês: aviso da pausa', d.config.lang === 'en' && told.some((n) => n.title === 'Break time' && n.body === 'You did 50 min of focus. Start the 10 min break in Tikko when you are ready.'), JSON.stringify(told.slice(-3)));
  Object.assign(track, real); await actions.set({ key: 'bar', value: false }); await actions.set({ key: 'lang', value: 'pt' });
};
