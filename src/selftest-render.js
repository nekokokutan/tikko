// Part of the self-test: render with nobody at the PC. The load is a process of our own under another name, never a real program; made-up data only.
const fs = require('fs'), path = require('path'), cp = require('child_process');
module.exports = async function render({ win, actions, line, renders, data, dir, js, shot, click, check, wait }) {
  const clock = require('./core/clock'), track = require('./core/track'), D = require('./core/day'), d = data(), key = clock.dayKey();
  const redraw = async () => { win().webContents.send('state', await actions.state()); await wait(400); };
  const text = (sel) => js(`(document.querySelector(${JSON.stringify(sel)}) || {}).innerText || ''`), go = async (p) => { await click(`nav [data-page=${p}]`); await wait(400); };
  const kind = async (k) => { await click(`[data-act=sumKind][data-k=${k}]`); await wait(500); };
  const fits = () => js(`document.querySelector('#form').scrollWidth <= document.querySelector('#form').clientWidth && [...document.querySelectorAll('#page .n, #page .stats b, #page .stats small, #when, .pair > span')].every((e) => e.scrollWidth <= e.clientWidth + 1)`);
  const size = async (w, h) => { const b = win().getBounds(); win().setBounds({ ...b, width: w, height: h }); await wait(500); };
  const AE = 'C:\\Program Files\\Adobe\\Adobe After Effects 2025\\Support Files\\AfterFX.exe', ae = clock.idOf(AE);
  await actions.set({ key: 'lang', value: 'pt' }); await size(1008, 808);
  const clean = () => { line.prune('9999-12'); d.apps.length = 0; d.skip = []; for (const b of [...clock.BOXES, ...clock.RENDER_BOXES]) d[b] = {}; Object.assign(d.config, { auto: true, line: true, idleLimit: 60, paused: false }); clock.add(d, AE, 'After Effects', true); };
  clean();

  // 1. Nothing rendered: the word does not show up.
  await go('hoje'); await redraw(); check('render: sem render, Hoje não fala nisso', !/Render/.test(await text('#page')), (await text('.hero')).replace(/\s+/g, ' '));
  await go('resumo'); await kind('week'); check('render: sem render, Resumo não fala nisso', !/Render/.test(await text('#page')));

  // 2. Real detection, with our own load process (a copy of node with another name) and the list swapped to it.
  const exe = path.join(dir, 't83carga.exe'), out = path.join(dir, 't83carga.bin'); fs.copyFileSync(process.env.TEST_NODE || 'C:\\Program Files\\nodejs\\node.exe', exe);
  const me = clock.idOf(exe), real = { foreground: track.foreground, idleSeconds: track.idleSeconds }, kids = [];
  // still: does nothing; loop: one core, writes nothing (like a preview playing); work: one core and writes to disk (like a render)
  const load = (mode, secs) => { const k = cp.spawn(exe, ['-e', `const fs=require('fs'),end=Date.now()+${secs * 1000},b=Buffer.alloc(65536);let n=0,last=0;if('${mode}'==='still')setTimeout(()=>{},${secs * 1000});else for(;Date.now()<end;){for(let i=0;i<1e5;i++)n+=i;if('${mode}'==='work'&&Date.now()-last>=100){last=Date.now();fs.appendFileSync(${JSON.stringify(out)},b);}}`], { stdio: 'ignore', windowsHide: true }); kids.push(k); return new Promise((r) => k.on('exit', r)); };
  const until = async (f, ms) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await wait(250)) if (await f()) return true; return false; };
  const live = async () => (await actions.state()).live;
  try {
    renders.test({ names: { 't83carga.exe': 'Carga de teste' }, batch: [], every: 1000, enter: 2, leave: 2 });
    track.foreground = () => ({ pid: 1, path: AE }); track.idleSeconds = () => 90; await wait(2200);
    const idle0 = (d.idleDays[key] || {})[ae] || 0; check('render: ninguém mexendo, After na frente: ocioso como antes', (await live()).why === 'idle' && idle0 >= 1, String(idle0));
    let seen = false; const watch = setInterval(() => { if (renders.names(d)[me]) seen = true; }, 200);
    await load('still', 3); await wait(800); check('render: programa aberto parado não é render', !seen && (await live()).why === 'idle');
    await load('loop', 3); await wait(800); check('render: trabalha pesado sem gravar nada (prévia em repetição) não é render', !seen && (await live()).why === 'idle' && !line.day(key).seg.some((g) => g.st === D.RENDER));
    clearInterval(watch);
    const idleW = (d.idleDays[key] || {})[ae] || 0, t0 = Date.now(), job = load('work', 10), on = await until(async () => (await live()).why === 'render', 9500), at = Date.now() - t0;
    check('render: trabalho pesado gravando no disco vira Render em poucos segundos', on, `${at} ms ${on ? '' : JSON.stringify([require('./core/render').look({ 't83carga.exe': 'x' }), kids.map((k) => [k.pid, k.exitCode, k.signalCode, k.spawnfile])])}`);
    await go('hoje'); await wait(300); check('render: a tela diz o que está renderizando', /Renderizando: Carga de teste/.test(await text('#status')) && /Renderizando: Carga de teste/.test(await text('#np')), await text('#status')); await shot('r01-renderizando');
    await job; const off = await until(async () => (await live()).why === 'idle', 5000);
    const box = (d.renderDays[key] || {})[me] || 0, tl = line.day(key).pc.render, idle1 = (d.idleDays[key] || {})[ae] || 0;
    check('render: acabou o trabalho, volta a ocioso', off, `${box} s`);
    check('render: tempo de render bate na linha do tempo e no programa (6 a 13 s para 10 s de carga)', box >= 6 && box <= 13 && Math.abs(tl - box) <= 1, `caixa ${box} linha ${tl}`);
    check('render: o After na frente não ganhou ocioso enquanto renderizava', idle1 - idleW <= Math.round((Date.now() - t0) / 1000) - box + 2 && !(d.days[key] || {})[ae], `ocioso ${idleW} -> ${idle1} em ${Math.round((Date.now() - t0) / 1000)} s, render ${box}`);
    check('render: nada de ativo, e o total do After não mudou', !(d.apps.find((a) => a.id === ae) || {}).total);
    const quiet = JSON.stringify(d.renderDays); track.idleSeconds = () => 0; await load('work', 2); await wait(600);
    check('render: com alguém mexendo, nada vira render', JSON.stringify(d.renderDays) === quiet && (await live()).why !== 'render');
  } finally { for (const k of kids) if (k.exitCode === null) try { k.kill(); } catch { /* already gone */ } Object.assign(track, real); renders.test({}); for (const f of [exe, out]) try { fs.unlinkSync(f); } catch { /* not there */ } }

  // 3. A made-up day: "I left it rendering and went to lunch". Numbers by hand.
  // From here on, nobody real is watched: desktop in front, someone at the PC, and a watcher that sees no program.
  track.foreground = () => ({ pid: 0, path: '' }); track.idleSeconds = () => 0; renders.test({ read: () => [] }); await wait(1200); clean();
  const now = new Date(), end = D.secOf(now), S = end - 4 * 3600 - 120, base = +new Date(now.getFullYear(), now.getMonth(), now.getDate()), y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1), yk = clock.dayKey(y);
  if (S < 0) { check('render: dia inventado precisa de 4 h desde meia-noite; rode depois das 4h05', false); return; }
  const BL = 'C:\\Program Files\\Blender Foundation\\Blender 4.2\\blender.exe', bl = clock.idOf(BL), at = (s, b = base) => b + s * 1000, yb = +y;
  line.add(at(9 * 3600, yb), at(10 * 3600, yb), D.USE, ae); line.add(at(10 * 3600, yb), at(10 * 3600 + 2700, yb), D.RENDER, bl); line.on([[at(9 * 3600, yb), at(10 * 3600 + 2700, yb)]], '2000-01-01');
  line.add(at(S), at(S + 7200), D.USE, ae); line.add(at(S + 7200), at(S + 11400), D.RENDER, ae); line.add(at(S + 11400), at(S + 11700), D.IDLE, ae); line.add(at(S + 11700), at(S + 14400), D.USE, ae); line.on([[at(S), at(S + 14400)]], '2000-01-01');
  d.days[key] = { [ae]: 9900 }; d.idleDays[key] = { [ae]: 300 }; d.days[yk] = { [ae]: 3600 }; d.renderDays[key] = { [ae]: 4200 }; d.renderDays[yk] = { [bl]: 2700 }; Object.assign(d.apps[0], { total: 13500, idle: 300 }); clock.paint(d);
  const all = (r) => (r.bars.some((b) => b.date === yk) ? 6900 : 4200), wk = clock.renders(d, clock.period(d, 'week', '', now));
  await go('ajustes'); await go('hoje'); await redraw(); await wait(1200); await redraw();
  check('dia inventado: Hoje mostra Render 1h 10min ao lado do ocioso', /Render 1h 10min/.test((await text('.hero')).replace(/\s+/g, ' ')) && /Ocioso 5min/.test((await text('.hero')).replace(/\s+/g, ' ')), (await text('.hero')).replace(/\s+/g, ' '));
  check('dia inventado: faixa e legenda com Render na cor própria', (await js(`document.querySelectorAll('.track i.render').length`)) >= 1 && /Render\s+1h 10min/.test(await text('.legend')) && (await js(`getComputedStyle(document.querySelector('.track i.render')).backgroundColor`)) === 'rgb(100, 210, 255)', await js(`getComputedStyle(document.querySelector('.track i.render')).backgroundColor + ' ' + document.querySelectorAll('.track i.render').length`));
  { const u = (await actions.state()).live.pc.use; check('dia inventado: em uso só o que foi usado (2h + 45min, mais os segundos do teste)', u >= 9900 && u < 9900 + 400, String(u)); } await shot('r02-hoje');
  await js(`(() => { const i = document.querySelector('.track i.render'), r = i.getBoundingClientRect(); i.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + r.width / 2 })); })()`); await wait(250);
  check('dia inventado: mouse na faixa diz Render e o programa', /Render: After Effects/.test(await text('.strip .tip')), await text('.strip .tip')); await shot('r03-hoje-dica');
  await click('[data-act=seeDay]'); await wait(700);
  const blk = await js(`[...document.querySelectorAll('.blk.render')].map((e) => e.innerText.replace(/\\s+/g, ' ')).join('|')`);
  check('dia inventado: lista do dia tem a linha de render com 1h 10min', /Render: After Effects 1h 10min/.test(blk), blk);
  check('dia inventado: números do dia com Render 1h 10min', /Render\s*1h 10min/.test(await text('.card.day .stats')), await text('.card.day .stats'));
  check('dia inventado: quadro Render com o programa', /After Effects\s+1h 10min/.test(await js(`[...document.querySelectorAll('.row.rend')].map((e) => e.innerText).join('|')`)) && await fits()); await shot('r04-dia'); await js(`document.querySelector('#form').scrollTo(0, 99999)`); await shot('r05-dia-fim');
  await click('[data-k=antes]'); await wait(500); check('dia inventado: ontem, Blender renderizou 45min', /Blender\s+45min/.test(await js(`[...document.querySelectorAll('.row.rend')].map((e) => e.innerText).join('|')`)), await text('#page'));
  await kind('week'); const rw = await js(`[...document.querySelectorAll('.row.rend')].map((e) => e.innerText.replace(/\\s+/g, ' ')).join('|')`);
  check('semana: quadro Render soma certo', wk.render === all(wk) && /After Effects 1h 10min/.test(rw) && (all(wk) === 4200 || /Blender 45min/.test(rw)) && await fits(), `${wk.render} ${rw}`);
  await js(`document.querySelector('.col.now').dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))`); await wait(300);
  check('semana: barra de hoje com Render na dica e no total (2h 45min + 5min + 1h 10min = 4h 00min)', /Render\s*1h 10min/.test(await text('.chart .tip')) && /Total\s*4h 00min/.test(await text('.chart .tip')) && /4h 00min/.test(await text('.col.now .bar b')), (await text('.chart .tip')).replace(/\s+/g, ' ')); await shot('r06-semana');
  await kind('month'); check('mês: Render aparece', /Render/.test(await text('#page')) && await fits()); await shot('r07-mes');

  // 4. English, and the smallest window, in both languages.
  for (const [lang, w, h, tag] of [['en', 1008, 808, 'en'], ['pt', 688, 608, 'pt-640'], ['en', 688, 608, 'en-640']]) {
    await actions.set({ key: 'lang', value: lang }); await size(w, h); await go('hoje'); await redraw();
    check(`${tag}: Hoje cabe e mostra Render`, /Render 1h 10min/.test((await text('.hero')).replace(/\s+/g, ' ')) && await fits() && !/undefined|NaN|null/.test(await text('#page')), (await text('.hero')).replace(/\s+/g, ' ')); await shot(`r08-${tag}-hoje`);
    await go('resumo'); await kind('day'); check(`${tag}: dia cabe e tem a linha de render`, (await js(`document.querySelectorAll('.blk.render').length`)) >= 1 && await fits()); await shot(`r09-${tag}-dia`);
    await kind('week'); check(`${tag}: semana cabe`, await fits() && /Render/.test(await text('#page'))); await shot(`r10-${tag}-semana`);
    await js(`document.querySelector('#form').scrollTo(0, 99999)`); await shot(`r11-${tag}-semana-fim`);
  }
  await actions.set({ key: 'lang', value: 'pt' }); Object.assign(track, real); renders.test({});
};
