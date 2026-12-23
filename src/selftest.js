// Runs only with TIKKO_SHOT=<folder>: drives the real app in a hidden window, captures each screen and logs the checks.
// TEST_NODE: a node.exe for the helper processes, since the packaged app cannot run as Node.
const fs = require('fs'), path = require('path');
module.exports = async function selftest({ foco, autoUpdate, iconOf, win, bar, actions, told, back, goals, mira, line, projects, renders, opens, data, keyErr, dir, quit }) {
  fs.mkdirSync(dir, { recursive: true });
  if (!require('./escondido')()) { fs.writeFileSync(path.join(dir, 'resultado.json'), JSON.stringify({ ok: [], fail: ['RECUSADO: o teste não está numa área escondida'] })); return quit(); }
  const out = { ok: [], fail: [] }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const check = (name, cond, extra = '') => { (cond ? out.ok : out.fail).push(name + (extra ? ` (${extra})` : '')); fs.writeFileSync(path.join(dir, 'parcial.json'), JSON.stringify(out, null, 1)); };
  const js = (code) => win().webContents.executeJavaScript(code, true);
  const shot = async (name, w = win()) => { await wait(650); let im; for (let i = 0; !im; i++) try { im = await w.webContents.capturePage(); } catch (e) { if (i > 8) throw e; await wait(400); } fs.writeFileSync(path.join(dir, name + '.png'), im.toPNG()); };
  const click = (sel) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
  try {
    await new Promise((r) => (win().webContents.isLoading() ? win().webContents.once('did-finish-load', r) : r()));
    win().showInactive(); await wait(500);
    await actions.set({ key: 'lang', value: 'pt' }); await wait(200);
    if (process.env.TIKKO_AUTO && process.env.TIKKO_AUTO !== 'demo') await actions.set({ key: 'askedStart', value: true }); // the installed app asks this one first, and only one question shows at a time
    if (process.env.TIKKO_AUTO === 'projetos') { await require('./selftest-projetos')({ win, actions, projects, data, dir, js, shot, click, check, wait }); throw 'fim'; }
    // 1: counting everything; demo: only leaves made-up data; the others: one feature each, on its own data or on top of the first.
    if (process.env.TIKKO_AUTO) {
      const A = process.env.TIKKO_AUTO, all = { win, bar, actions, line, renders, data, dir, js, shot, click, check, wait, told, foco, goals, opens };
      if (!['foco', 'habitos'].includes(A)) await require('./selftest-auto')(all);
      if (A !== 'demo') await actions.projSet({ asked: true }); if (A === 'habitos') await actions.sites({ op: 'later' }); // one question at a time: these are answered
      if (['foco', 'habitos', 'jogos', 'render', 'sites'].includes(A)) await require('./selftest-' + A)(all);
      throw 'fim';
    }
    check('instalação nova conta tudo sozinha', data().config.auto === true); await shot('00-primeira-vez'); await actions.set({ key: 'auto', value: false }); await wait(300); // from here on, only the list
    check('abre vazio com convite', await js(`!!document.querySelector('.empty .btn.main')`));
    await shot('01-vazio');

    await click('.empty .btn.main'); await wait(500);
    check('folha de adicionar abre', await js(`document.querySelector('#sheet').open`));
    await shot('02-adicionar');
    await click('#sheet [data-act=close]'); await wait(400);

    await actions.add({ path: 'C:\\Windows\\notepad.exe', name: 'Bloco de Notas' });
    const AE = 'C:\\Program Files\\Adobe\\Adobe After Effects 2025\\Support Files\\AfterFX.exe';
    await actions.add({ path: fs.existsSync(AE) ? AE : process.execPath, name: 'After Effects' });
    {
      await actions.state(); await wait(1500); // icons arrive gradually
      check('ícones chegam na tela sem redesenhar', await js(`document.querySelectorAll('#page .ico[data-path] img').length >= 2`));
      const st = await actions.state(), ic = st.apps.map((x) => x.icon);
      check('cada programa com o ícone do próprio .exe', ic.every((x) => x.startsWith('data:image/png')) && new Set(ic).size === ic.length);
      const extra = ['C:\\Windows\\explorer.exe', 'C:\\Windows\\System32\\mspaint.exe', 'C:\\Windows\\System32\\cmd.exe', 'C:\\Program Files\\Adobe\\Adobe Photoshop 2025\\Photoshop.exe'].filter((x) => fs.existsSync(x));
      const got = []; for (const x of extra) got.push(await iconOf(x));
      check('ícone de outros programas (' + extra.length + ')', got.every((x) => x.startsWith('data:image/png')) && new Set(got.concat(ic)).size === got.length + ic.length);
      check('programa que sumiu: sem ícone, mostra a inicial', (await iconOf('C:\\nao-existe\\sumiu.exe')) === '');
    }
    let erro = ''; try { await actions.add({ path: 'C:\\Windows\\notepad.exe' }); } catch (e) { erro = e.message; }
    check('recusa programa repetido', /já está/.test(erro), erro);
    erro = ''; try { await actions.add({ path: 'C:\\Windows\\win.ini' }); } catch (e) { erro = e.message; }
    check('recusa o que não é programa', /\.exe/.test(erro), erro);
    const d = data(), k = require('./core/clock').dayKey();
    // Sample data: about 13 months of days, and merged months before that.
    const N = d.apps[0].id, A = d.apps[1].id, now = new Date();
    d.days[k] = { [N]: 754, [A]: 9432 }; d.idleDays[k] = { [N]: 120, [A]: 3903 };
    for (let i = 1; i < 380; i++) {
      const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), key = require('./core/clock').dayKey(t);
      if (t.getDay() === 0 || i % 11 === 0) continue;
      d.days[key] = { [A]: 3600 * (2 + (i * 7) % 6) + 660, [N]: 300 + (i % 5) * 420 }; d.idleDays[key] = { [A]: 900 * ((i * 5) % 9), [N]: 60 * (i % 4) };
    }
    for (let i = 14; i < 26; i++) { const t = new Date(now.getFullYear(), now.getMonth() - i, 1), key = require('./core/clock').dayKey(t).slice(0, 7); d.months[key] = { [A]: 3600 * (60 + (i * 13) % 50) }; }
    for (const a of d.apps) for (const [f, bs] of [['total', [d.days, d.months]], ['idle', [d.idleDays, d.idleMonths]]]) a[f] = bs.flatMap((b) => Object.values(b)).reduce((s, c) => s + (c[a.id] || 0), 0);
    await actions.state(); win().webContents.send('state', await actions.state()); await wait(300);
    check('lista os 2 programas', (await js(`document.querySelectorAll('#page .row.top').length`)) === 2);
    check('total de hoje somado', (await js(`document.querySelector('#total').textContent`)) === '2:49:46', await js(`document.querySelector('#total').textContent`));
    check('ocioso e total de hoje', (await js(`document.querySelector('#dayIdle').textContent + ' ' + document.querySelector('#dayAll').textContent`)) === '1:07:03 3:56:49', await js(`document.querySelector('.pair').textContent`));
    check('cada programa com ativo, ocioso e total', (await js(`document.querySelectorAll('#page .row.top')[1].querySelector('.nums').innerText.split(/\\s+/).join(' ')`)) === '2:37:12 1:05:03 3:42:15', await js(`document.querySelectorAll('#page .row.top')[1].querySelector('.nums').innerText`));
    check('explica o ocioso na tela', /sem mouse nem teclado por mais de 1 minuto/.test(await js(`document.querySelector('#page .note').textContent`)));
    await shot('03-hoje');
    { // The real clock on a fake Windows: program in front, then no input, then updated into another folder.
      const t = require('./core/track'), real = { foreground: t.foreground, idleSeconds: t.idleSeconds }, was = JSON.stringify(d), say = () => js(`document.querySelector('#status').textContent + ' / ' + document.querySelector('#npT').textContent`);
      const use = async (p, idle) => { t.foreground = () => ({ pid: 1, path: p }); t.idleSeconds = () => idle; await wait(2300); };
      await use(d.apps[1].path, 0); const a1 = d.days[k][A];
      check('contando: ativo anda', a1 > 9432 && await js(`document.querySelector('#status').textContent === 'Contando: After Effects' && !!document.querySelector('#dot.on')`), await say()); await shot('03b-contando');
      await actions.set({ key: 'bar', value: true }); await use(d.apps[1].path, 61); const a2 = d.days[k][A];
      await wait(1100);
      check('ocioso: só o ocioso anda, e a tela diz qual programa', d.idleDays[k][A] > 3903 && d.days[k][A] === a2 && await js(`document.querySelector('#status').textContent === 'Ocioso: After Effects' && !document.querySelector('#dot.on') && /^Ocioso 1:05/.test(document.querySelector('#npT').textContent)`), await say()); await shot('03c-ocioso');
      check('barrinha diz Ocioso', await bar().webContents.executeJavaScript(`document.querySelector('#name').textContent + ' ' + document.querySelector('#time').textContent`).then((x) => /^Ocioso 1:05/.test(x))); await shot('08d-barrinha-ociosa', bar());
      await actions.pause(); const sum = () => JSON.stringify([d.days[k], d.idleDays[k]]), s0 = sum(); await wait(2200); check('pausado: nem ativo nem ocioso', sum() === s0); await actions.pause();
      const V = (v) => 'C:\\nao-existe\\Discord\\phoenix-2.0.' + v + '\\Discord.exe';
      await actions.add({ path: V(101989) }); await use(V(102000), 0);
      const x = d.apps.filter((q) => /discord/.test(q.id)); check('programa atualizado em outra pasta: mesmo item, caminho novo', x.length === 1 && x[0].path === V(102000) && x[0].total > 0, JSON.stringify(x));
      const file = JSON.parse(fs.readFileSync(path.join(process.env.TIKKO_DATA, 'tikko.json'), 'utf8')); check('arquivo gravado no formato novo', file.v === 2 && file.idleDays[k][A] > 3903 && Object.keys(file.months).length === 12);
      Object.assign(t, real); await actions.set({ key: 'bar', value: false }); await wait(1200);
      const back = JSON.parse(was); for (const q of ['apps', 'days', 'idleDays', 'months', 'idleMonths']) d[q] = back[q];
      win().webContents.send('state', await actions.state()); await wait(400);
    }

    await click('#page .row.top'); await wait(500);
    check('folha do programa abre', await js(`!!document.querySelector('#rename')`));
    check('folha com hoje e desde o início', (await js(`document.querySelectorAll('.tbl .nums').length + ' ' + document.querySelectorAll('.tbl .nums')[0].innerText.split(/\\s+/).join(' ')`)) === '2 0:12:34 0:02:00 0:14:34', await js(`document.querySelector('.tbl').innerText`));
    await shot('04-programa');
    await js(`document.querySelector('#rename').value = 'Notas'`); await click('#sheet .btn.main'); await wait(500);
    check('renomeia', d.apps[0].name === 'Notas', d.apps[0].name);

    await actions.pause(); await wait(300);
    check('pausa', d.config.paused === true && (await js(`document.querySelector('#status').textContent`)) === 'Pausado');
    check('idioma inicial vem do Windows', ['pt', 'en'].includes(d.config.lang), d.config.lang);
    await shot('05-pausado');
    await actions.pause();

    // Summary: week, month and year
    const heads = () => js(`document.querySelector('#when').textContent`), cols = () => js(`document.querySelectorAll('.col').length`);
    const fits = () => js(`document.querySelector('#form').scrollWidth <= document.querySelector('#form').clientWidth && [...document.querySelectorAll('#page .n, #page .stats b, #page .stats small, #when, .col b')].every((e) => e.scrollWidth <= e.clientWidth + 1)`);
    const kind = async (x) => { await click(`[data-act=sumKind][data-k=${x}]`); await wait(300); };
    await click('nav [data-page=resumo]'); await wait(300);
    check('guia Resumo no lugar de Semana', (await js(`document.querySelector('#bar h1').textContent + ' ' + [...document.querySelectorAll('.seg button')].map((b) => b.textContent).join()`)) === 'Resumo Dia,Semana,Mês,Ano,Programas,Categorias');
    check('semana com 7 barras e o próximo desligado', (await cols()) === 7 && await js(`document.querySelector('[data-k=seguinte]').disabled && !document.querySelector('[data-k=antes]').disabled`), await heads());
    await shot('06-resumo-semana');
    const w0 = await heads(); await click('[data-k=antes]'); await wait(300);
    check('semana anterior', (await heads()) !== w0 && await js(`!document.querySelector('[data-k=seguinte]').disabled && document.activeElement !== null`), await heads());
    check('semana anterior cabe na tela', await fits()); await shot('06b-semana-anterior');
    await click('[data-k=seguinte]'); await wait(300); check('volta para a semana de agora', (await heads()) === w0);
    await kind('month'); check('mês com uma barra por dia', (await cols()) === new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), await heads()); await shot('06c-resumo-mes');
    await js(`document.querySelectorAll('.col')[4].dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))`);
    check('passar o mouse mostra os números do dia', await js(`!document.querySelector('.chart .tip').hidden && /Em uso.*Ocioso.*Total/.test(document.querySelector('.chart .tip').textContent)`), await js(`document.querySelector('.chart .tip').innerText`)); await shot('06d-mes-dica');
    { // program color: same in the list and the chart, change it and restore the default
      const bg = (q) => js(`[...document.querySelectorAll(${JSON.stringify(q)})].map((e) => getComputedStyle(e).backgroundColor)`), lista = await bg('.cor i'), barras = await bg('.month .bar i');
      check('cada programa com uma cor, a mesma na lista e no gráfico', lista.length === d.apps.length && new Set(lista).size === lista.length && lista.every((x) => barras.includes(x)), lista.join(' '));
      const id = await js(`document.querySelector('.cor').dataset.id`); await click('.cor'); await wait(400); check('clicar na cor abre a escolha com 8 cores', (await js(`document.querySelectorAll('#sheet .cores button').length`)) === 8); await shot('06f-cores');
      await click('#sheet .cores button:nth-child(7)'); await wait(400); check('trocar a cor muda a lista e o gráfico na hora', (await bg('.cor i'))[0] === 'rgb(152, 135, 239)' && (await bg('.month .bar i')).includes('rgb(152, 135, 239)') && d.apps.find((x) => x.id === id).color === 6); await shot('06g-cor-trocada');
      await click('#sheet .foot .left'); await wait(400); check('voltar ao padrão', (await bg('.cor i'))[0] === lista[0] && d.apps.find((x) => x.id === id).color === undefined && await js(`document.querySelector('#sheet .foot .left').disabled`)); await click('#sheet [data-act=close]'); await wait(300);
    }
    { // Tab switch: drawn in the frame of the click, sliding marker, no queue on fast clicks, and frame rate under load
      const P = ['hoje', 'resumo', 'ajustes'];
      const r = await js(`(async () => { const c = (p) => document.querySelector('nav [data-page=' + p + ']').click(), y = () => new DOMMatrix(getComputedStyle(document.querySelector('#mark')).transform).f, raf = () => new Promise(requestAnimationFrame), h = document.querySelector('#bar h1');
        c('${P[2]}'); await new Promise((r) => setTimeout(r, 400)); const fim = y(), t0 = h.textContent; c('${P[0]}'); const ja = h.textContent !== t0, op = +getComputedStyle(document.querySelector('#page')).opacity; await raf(); await raf(); await raf(); const meio = y();
        c('${P[1]}'); const vira = y(); await new Promise((r) => setTimeout(r, 400)); const alvo = document.querySelector('.tab.on').offsetTop;
        return { ja, op, fim, meio, vira, para: y() === alvo, uma: document.querySelector('#page').getAnimations().length }; })()`);
      check('guia nova aparece no quadro do clique e o marcador desliza sem pular', r.ja && r.op >= 0.35 && r.meio < r.fim && r.meio > 0 && Math.abs(r.vira - r.meio) < 12 && r.para && r.uma === 0, JSON.stringify(r));
      const medir = () => js(`(async () => { const f = []; let l = performance.now(), on = true; const tick = (n) => { f.push(n - l); l = n; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick); for (let i = 0; i < 24; i++) { document.querySelector('nav [data-page=' + ${JSON.stringify(P)}[i % 3] + ']').click(); await new Promise((r) => setTimeout(r, 120)); } on = false; f.shift(); f.sort((a, b) => a - b); return { quadros: f.length, meio: +f[f.length >> 1].toFixed(1), p95: +f[Math.floor(f.length * .95)].toFixed(1), pior: +f[f.length - 1].toFixed(1) }; })()`);
      const livre = await medir(); const { spawn: sp } = require('child_process'), os2 = require('os');
      const carga = Array.from({ length: Math.max(2, os2.cpus().length >> 1) }, () => { const c = sp(process.env.TEST_NODE || process.execPath, ['-e', 'const f=Date.now()+6000;while(Date.now()<f);'], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, stdio: 'ignore' }); try { os2.setPriority(c.pid, 10); } catch { /* continue */ } return c; });
      await wait(600); const cheio = await medir(); carga.forEach((c) => c.kill());
      check('troca de guia fluida, livre e com o PC ocupado', livre.p95 < 34 && cheio.p95 < 34 && cheio.pior < 100, JSON.stringify({ livre, cheio }));
      await js(`document.querySelector('nav [data-page=${P[1]}]').click()`); await wait(400); }
    { const ev = (type, sel) => js(`document.querySelector(${JSON.stringify(sel)}).dispatchEvent(new PointerEvent('${type}', { bubbles: true, button: 0 }))`), on = () => js(`document.querySelector('#tip').matches(':popover-open')`);
      await ev('pointermove', '.stats [data-tip=ocioso]'); await wait(250); const cedo = await on(); await wait(500);
      check('balão aparece com o mouse parado, não antes', !cedo && await on() && await js(`/render/.test(document.querySelector('#tip').textContent)`)); await shot('06f-balao');
      await ev('pointermove', '#bar h1'); await wait(100); check('balão some ao sair', !(await on()));
      const antes = await js(`document.querySelector('.seg .on').dataset.k`);
      await js(`(() => { const e = document.querySelector('.stats [data-tip=ativo]'); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); })()`); await wait(600); check('segurar o clique mostra o balão', await on()); await ev('pointerup', '.stats [data-tip=ativo]'); await wait(50); await ev('pointermove', '#bar h1');
      await js(`document.querySelector('.seg [data-k=${antes}]').focus()`); await actions.set({ key: 'hideFullscreen', value: true }); await wait(250);
      check('teclado não perde o lugar quando a tela atualiza', await js(`document.activeElement.dataset.k === '${antes}'`));
      check('todo balão tem texto nos dois idiomas e nenhum title nativo', await js(`Object.values(TIPS).every((x) => x.length === 2 && x.every((y) => y.length > 20 && y.length < 190)) && ![...document.querySelectorAll('[title]')].some((x) => !x.closest('#conta'))`), await js(`[...document.querySelectorAll('[title]')].map((x) => x.outerHTML.slice(0, 120)).join()`)); }
    await kind('year'); check('ano com 12 barras', (await cols()) === 12, await heads()); check('ano cabe na tela', await fits()); await shot('06e-resumo-ano');
    await click('[data-k=antes]'); await wait(300); check('ano anterior', (await heads()) === String(now.getFullYear() - 1), await heads()); await shot('06f-ano-anterior');
    await kind('month'); check('mês antigo: só o total, sem barras', (await cols()) === 0 && /ficou só o total/.test(await js(`document.querySelector('.note.solo').textContent`)), await heads()); await shot('06g-mes-antigo');
    for (let i = 0; i < 40 && await js(`!document.querySelector('[data-k=antes]').disabled`); i++) { await click('[data-k=antes]'); await wait(60); }
    check('para no primeiro mês com tempo', await js(`document.querySelector('[data-k=antes]').disabled`), await heads());
    for (let i = 0; i < 60 && await js(`!document.querySelector('[data-k=seguinte]').disabled`); i++) { await click('[data-k=seguinte]'); await wait(60); }
    { const m = require('./core/clock').dayKey().slice(0, 7), x = {}; for (const b of ['days', 'idleDays']) { x[b] = d[b]; d[b] = Object.fromEntries(Object.entries(d[b]).filter(([q]) => !q.startsWith(m))); } win().webContents.send('state', await actions.state()); await wait(400);
      check('mês vazio com frase curta', (await js(`(document.querySelector('.none') || {}).textContent`)) === 'Nada contado neste mês.'); await shot('06h-mes-vazio'); Object.assign(d, x); }
    await kind('week');

    await click('nav [data-page=ajustes]'); await shot('07-ajustes');
    { // our other apps: icons load, this app is not listed, name in bold in the tooltip, and only links from our own list open
      await js(`document.querySelector('.others').scrollIntoView({ block: 'center' })`); await wait(300);
      const o = await js(`[...document.querySelectorAll('.others button')].map((b) => ({ id: b.dataset.id, ok: b.querySelector('img').naturalWidth > 0, l: b.getAttribute('aria-label') }))`);
      check('outros apps: 8 ícones, sem o próprio app', o.length === 8 && o.every((x) => x.ok && x.l) && !o.some((x) => x.id === 'tikko'), JSON.stringify(o.map((x) => x.id)));
      await js(`(() => { const e = document.querySelector('.others [data-id=flare]'), b = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: b.x + 9, clientY: b.y + 9 })); })()`); await wait(800);
      check('outros apps: balão com nome e descrição', (await js(`document.querySelector('#tip.on b')?.textContent + '|' + document.querySelector('#tip').textContent`)).startsWith('Flare|FlareAvisa no PC')); await shot('07z-outros-apps');
      const sh = require('electron').shell, was = sh.openExternal, urls = []; sh.openExternal = async (u) => { urls.push(u); }; await click('.others [data-id=flare]'); await wait(200); await actions.other({ id: 'https://exemplo.com' }); sh.openExternal = was;
      check('outros apps: abre só o endereço da nossa lista', urls.join() === 'https://7zone.com.br/apps/flare', urls.join());
      await js(`document.querySelector('#form').scrollTo(0, 0)`); await wait(200);
    }
    check('nenhum atalho de fábrica', d.config.keys.pause === '' && d.config.keys.bar === '');
    check('barrinha desligada de fábrica', d.config.bar === false && !bar());

    await click('nav [data-page=barra]'); await shot('07b-barrinha-pagina');
    check('prévia com 4 cantos', (await js(`document.querySelectorAll('.spot').length`)) === 4);
    await actions.set({ key: 'bar', value: true }); await wait(1200);
    check('barrinha abre', !!bar() && bar().isVisible());
    check('barrinha não pega foco', !!bar() && !bar().isFocusable() && !bar().isFocused());
    check('barrinha sempre por cima', !!bar() && bar().isAlwaysOnTop());
    if (bar()) await shot('08-barrinha', bar());
    const b0 = bar().getBounds();
    await click('.spot.bl'); await wait(500);
    const b1 = bar().getBounds();
    check('canto de baixo à esquerda move a barrinha', d.config.barCorner === 'bl' && b1.x < b0.x && b1.y > b0.y, JSON.stringify(b1));
    await actions.set({ key: 'barSize', value: 'l' }); await wait(400);
    check('tamanho grande aumenta', bar().getBounds().width > b1.width, String(bar().getBounds().width));
    await actions.set({ key: 'barOpacity', value: 60 }); await wait(200);
    check('opacidade 60%', Math.abs(bar().getOpacity() - 0.6) < 0.02, String(bar().getOpacity()));
    await actions.set({ key: 'barOpacity', value: 5 }); check('opacidade nunca some de vez', d.config.barOpacity === 30);
    bar().webContents.send('x'); require('electron').ipcMain.emit('bar-list', { sender: bar().webContents }); await wait(500);
    check('lista de programas abre e cresce para cima no canto de baixo', bar().getBounds().height > b1.height * 1.2 && Math.abs((bar().getBounds().y + bar().getBounds().height) - (b1.y + b1.height)) < 12, JSON.stringify(bar().getBounds()));
    await shot('08b-barrinha-lista', bar()); await shot('08c-pagina-barrinha-ligada');
    await actions.set({ key: 'barSize', value: 'm' }); await actions.set({ key: 'barOpacity', value: 100 }); await actions.set({ key: 'barCorner', value: 'tr' });
    { // "Close" in the Windows menu turns the option off; closing from outside (installer) leaves it alone
      const post = require('koffi').load('user32.dll').func('bool __stdcall PostMessageW(intptr_t h, uint32 m, uintptr_t w, intptr_t l)'), h = () => bar().getNativeWindowHandle().readInt32LE(0), sw = () => js(`document.querySelector('.switch[data-key=bar]').getAttribute('aria-checked')`);
      await click('nav [data-page=barra]'); await wait(200); check('chave da barrinha ligada', (await sw()) === 'true');
      post(h(), 0x0112, 0xF060, 0); await wait(700);
      check('Fechar no botão direito: barrinha some, opção desliga e a tela mostra', !bar() && d.config.bar === false && (await sw()) === 'false'); await shot('08d-fechou-pelo-menu');
      check('...e fica desligada no arquivo, para a próxima abertura', JSON.parse(fs.readFileSync(path.join(require('electron').app.getPath('userData'), 'tikko.json'), 'utf8')).config.bar === false);
      await actions.set({ key: 'bar', value: true }); await wait(1200); check('liga de novo depois de fechar pelo menu', !!bar() && bar().isVisible() && (await sw()) === 'true');
      post(h(), 0x0010, 0, 0); await wait(500); check('fechada de fora: a opção continua ligada', !bar() && d.config.bar === true);
      await actions.set({ key: 'bar', value: true }); await wait(1000);
    }
    await actions.set({ key: 'bar', value: false }); await wait(300);
    check('barrinha fecha', !bar());

    await actions.key({ which: 'pause', accel: 'Ctrl+Alt+Shift+F9' });
    check('atalho registra', d.config.keys.pause === 'Ctrl+Alt+Shift+F9' && !keyErr.pause);
    erro = ''; try { await actions.key({ which: 'bar', accel: 'Ctrl+Alt+Shift+F9' }); } catch (e) { erro = e.message; }
    check('recusa atalho repetido', /outro atalho/.test(erro), erro);
    erro = ''; try { await actions.key({ which: 'bar', accel: 'A' }); } catch (e) { erro = e.message; }
    check('recusa tecla sozinha', /Ctrl, Alt ou Shift/.test(erro), erro);
    await wait(300); await shot('09-atalho');
    await actions.key({ which: 'pause', accel: '' });
    check('atalho limpa', d.config.keys.pause === '');

    await actions.set({ key: 'idleLimit', value: 300 }); check('ausência 5 min', d.config.idleLimit === 300);
    await actions.set({ key: 'idleLimit', value: 123 }); check('valor estranho volta a 1 min', d.config.idleLimit === 60);
    erro = ''; try { await actions.set({ key: 'paused', value: true }); } catch (e) { erro = e.message; }
    check('recusa ajuste desconhecido', !!erro);

    await click('nav [data-page=ajustes]'); await wait(200);
    check('cartão Sobre e Sair nos Ajustes', await js(`!!document.querySelector('#about') && !!document.querySelector('[data-act=quit]')`));
    check('3 botões de janela, na ordem', (await js(`[...document.querySelectorAll('#bar .wb')].map((b) => b.dataset.act).join()`)) === 'winMin,winMax,winClose');
    await click('#bar .wb.x'); await wait(500);
    check('primeiro fechar explica a bandeja', (await js(`document.querySelector('#sheet').open && !!document.querySelector('[data-act=trayOk]')`)) && win().isVisible());
    await shot('09b-aviso-bandeja');
    await click('[data-act=trayOk]'); await wait(500);
    check('Entendi guarda na bandeja e não avisa de novo', !win().isVisible() && d.config.seenTray === true);
    win().showInactive(); await wait(300);
    { const b = win().getBounds(); win().setBounds({ ...b, width: 640 + 48, height: 560 + 48 }); } await wait(500);
    check('janela estreita: barra lateral só com ícones', (await js(`document.querySelector('#side').offsetWidth`)) === 52 && (await js(`getComputedStyle(document.querySelector('.tab span')).display`)) === 'none', await js(`[document.querySelector('#side').offsetWidth, document.body.offsetWidth, innerWidth].join()`) + ' ' + JSON.stringify(win().getBounds()));
    check('sem rolagem horizontal', await js(`document.documentElement.scrollWidth <= innerWidth && document.querySelector('#form').scrollWidth <= document.querySelector('#form').clientWidth`));
    await shot('09c-estreita');
    await click('nav [data-page=hoje]'); await wait(300); check('Hoje cabe em 640', await fits()); await shot('09e-estreita-hoje');
    await click('nav [data-page=resumo]'); await wait(300); check('Resumo semana cabe em 640', await fits()); await shot('09f-estreita-semana');
    await kind('month'); check('Resumo mês cabe em 640', await fits()); await shot('09g-estreita-mes');
    await kind('year'); check('Resumo ano cabe em 640', await fits()); await shot('09h-estreita-ano');
    await kind('week'); await click('nav [data-page=ajustes]');
    { const b = win().getBounds(); win().setBounds({ ...b, width: 960 + 48, height: 760 + 48 }); } await wait(500);
    check('volta sozinha acima de 860', (await js(`document.querySelector('#side').offsetWidth`)) === 212);
    await click('#bar [data-act=winMax]'); await wait(600); { const wa = require('electron').screen.getDisplayMatching(win().getBounds()).workArea, b = win().getBounds(); check('maximiza: ocupa a área de trabalho, sem folga nem cantos', b.width === wa.width && b.height === wa.height && await js(`document.documentElement.classList.contains('max') && document.body.offsetWidth === innerWidth`), JSON.stringify(b)); await shot('09d-maximizada'); await click('nav [data-page=resumo]'); await wait(300); check('Resumo cabe na janela maximizada', await fits()); await shot('09i-maximizada-resumo'); await click('nav [data-page=ajustes]'); await wait(200); }
    await click('#bar [data-act=winMax]'); await wait(600); check('restaura no tamanho de antes', win().getBounds().width === 960 + 48 && await js(`!document.documentElement.classList.contains('max') && document.body.offsetWidth === innerWidth - 48`));
    check('moldura: janela transparente com 24px de folga e cantos de 28', await js(`getComputedStyle(document.body).borderRadius.startsWith('28px') && document.body.getBoundingClientRect().left === 24`));
    // End-to-end update against a slow local server: nothing goes online and nothing is installed.
    {
      const http = require('http'), crypto = require('crypto');
      const exe = Buffer.alloc(400000, 7), sha = crypto.createHash('sha256').update(exe).digest('hex');
      let base = ''; const kp = crypto.generateKeyPairSync('ed25519');
      const srv = http.createServer((q, r) => {
        if (q.url === '/version.json') { const t = { version: '9.9.9', url: base + 'Tikko-Setup-9.9.9.exe', sha256: sha, changes: { pt: ['Barrinha mais leve', 'Correções pequenas'] } }; return r.end(JSON.stringify({ tikko: { ...t, sig_key: 'teste', sig: crypto.sign(null, Buffer.from(`7zone-update-v1\ntikko\n${t.version}\n${t.url}\n${t.sha256}`), kp.privateKey).toString('base64') } })); }
        r.setHeader('content-length', exe.length); let i = 0;
        const t = setInterval(() => { r.write(exe.subarray(i, i + 40000)); i += 40000; if (i >= exe.length) { clearInterval(t); r.end(); } }, 700);
      });
      await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
      base = `http://127.0.0.1:${srv.address().port}/`; process.env.TIKKO_TEST_UPDATE = base + 'version.json';
      require('./core/updater').addTestKey('teste', kp.publicKey.export({ format: 'der', type: 'spki' }).subarray(12).toString('base64'));
      await click('#about .btn'); await wait(1200);
      check('achou versão nova e abriu o pop-up com o que mudou', await js(`document.querySelector('#sheet').open && document.querySelectorAll('#sheet .news li').length === 2 && !!document.querySelector('[data-act=upInstall]')`));
      await shot('12-atualizacao');
      await click('[data-act=upInstall]'); await wait(1500);
      const mid = await js(`({ n: (document.querySelector('#pctN') || {}).textContent, hide: !!document.querySelector('#sheet [data-act=close].main'), txt: document.querySelector('#sheet .uphead p').textContent, news: document.querySelectorAll('#sheet .news li').length })`);
      check('baixando: barra com %, aviso, lista e Esconder', /^\d+%$/.test(mid.n || '') && mid.n !== '100%' && mid.hide && /continuar usando/.test(mid.txt) && mid.news === 2, JSON.stringify(mid));
      await shot('13-baixando');
      await click('#sheet [data-act=close]'); await wait(500);
      const hid = await js(`({ open: document.querySelector('#sheet').open, cls: document.querySelector('#updPill').className, txt: document.querySelector('#updPill span').textContent, fill: !!document.querySelector('#updPill.busy .fill') })`);
      check('Esconder fecha o pop-up e a pílula mostra o progresso', !hid.open && hid.cls === 'on busy' && /^Baixando \d+%/.test(hid.txt) && hid.fill, JSON.stringify(hid));
      await click('nav [data-page=hoje]'); await wait(300);
      check('dá para usar o app enquanto baixa', (await js(`document.querySelector('#bar h1').textContent`)) === 'Hoje');
      await wait(8000);
      check('terminou de baixar e conferir: parte para instalar sem outro clique', (await actions.state()).update.applied === true && await js(`!document.querySelector('#sheet').open`));
      await click('#updPill'); await wait(400); check('clicar no botão reabre a janela de atualização', await js(`document.querySelector('#sheet').open`)); await click('#sheet [data-act=close]'); await wait(300);
      srv.close(); await wait(200);
      await click('#updPill'); await wait(300); await click('[data-act=upInstall]'); await wait(2500);
      check('falhou (servidor fora): janela reabre com o motivo e Tentar de novo', await js(`document.querySelector('#sheet').open && !!document.querySelector('#sheet .err') && document.querySelector('[data-act=upInstall]').textContent === 'Tentar de novo'`));
      await shot('14-falhou'); await click('#sheet [data-act=close]'); await wait(300);
 await click('nav [data-page=ajustes]'); await wait(300);
    }
    { const b = win().getBounds(); win().setBounds({ ...b, width: 660 + 48, height: 520 + 48 }); await wait(400); await js(`toast('Teste do aviso'); 0`); await wait(600);
      check('aviso de baixo fica inteiro dentro da janela', await js(`(() => { const t = document.querySelector('#toast').getBoundingClientRect(), w = document.body.getBoundingClientRect(); return t.bottom <= w.bottom - 8 && t.right <= w.right && t.left >= w.left; })()`)); await shot('aviso-pequena'); win().setBounds(b); await wait(400); }
    { let e = ''; try { autoUpdate(); } catch (x) { e = String(x); } check('atualizar sozinho: a verificação de cada minuto roda sem erro', !e, e); }
    await actions.set({ key: 'lang', value: 'en' }); await wait(300);
    check('inglês', (await js(`document.querySelector('#bar h1').textContent`)) === 'Settings');
    await shot('10-english');
    await click('nav [data-page=hoje]'); await shot('11-today');
    check('Hoje em inglês', (await js(`[...document.querySelectorAll('.thead .n')].map((e) => e.textContent).join()`)) === 'In use,Idle,Total' && /no mouse or keyboard for over 1 minute/.test(await js(`document.querySelector('#page .note').textContent`)));
    await click('#page .row.top'); await wait(400); await shot('11b-program'); await click('#sheet .btn.main'); await wait(400);
    await click('nav [data-page=resumo]'); await wait(300);
    check('Resumo em inglês', (await js(`document.querySelector('#bar h1').textContent + ' ' + [...document.querySelectorAll('.seg button')].map((b) => b.textContent).join()`)) === 'Summary Day,Week,Month,Year,Programs,Categories', await heads());
    await shot('11c-summary-week'); await kind('month'); await shot('11d-summary-month'); await kind('year'); check('ano em inglês cabe', await fits()); await shot('11e-summary-year');
    await actions.set({ key: 'lang', value: 'pt' });

    await actions.reset({ id: d.apps[0].id }); check('zera', d.apps[0].total === 0);
    await actions.remove({ id: d.apps[0].id }); check('remove', d.apps.length === 1);

    { // Goals, the notice on return and "Click its window".
      await actions.add({ path: 'C:\\Windows\\notepad.exe', name: 'Bloco de Notas' }).catch(() => {}); await actions.add({ path: process.execPath, name: 'After Effects' }).catch(() => {}); told.length = 0;
      const t = require('./core/track'), key = require('./core/clock').dayKey(), was = JSON.stringify([d.days, d.idleDays]), a = d.apps[1], real = { foreground: t.foreground, idleSeconds: t.idleSeconds };
      await actions.set({ key: 'lang', value: 'pt' }); d.days[key] = { [a.id]: 3590 }; d.idleDays[key] = {}; told.length = 0;
      await actions.goal({ id: a.id, value: 60 }); await actions.set({ key: 'goal', value: 60 }); await click('nav [data-page=hoje]'); await wait(300);
      check('meta: barra do dia e linha do programa', await js(`/^Meta do dia: 1h/.test(document.querySelector('#goalN').textContent) && /^Meta por dia: 1h/.test(document.querySelector('[data-goal]').textContent)`), await js(`document.querySelector('#goalN').textContent + ' / ' + document.querySelector('[data-goal]').textContent`)); await shot('20-metas');
      check('meta: antes da hora, nada', told.length === 0);
      t.foreground = () => ({ pid: 1, path: a.path }); t.idleSeconds = () => 0; for (let i = 0; i < 30 && told.length < 2; i++) await wait(500); await wait(2500); told.splice(0, told.length, ...told.filter((x) => x.title !== 'Você voltou')); // the person may really have come back to the PC
      check('meta batida: um aviso do dia e um do programa, uma vez só', told.length === 2 && told.every((x) => x.title === 'Meta do dia batida') && told.some((x) => x.body === `${a.name}: 1h`) && told.some((x) => x.body === '1h de tempo em uso hoje'), JSON.stringify(told));
      check('meta batida na tela', await js(`/^Meta batida: 1h/.test(document.querySelector('#goalN').textContent) && /^Meta batida: 1h/.test(document.querySelector('[data-goal]').textContent)`)); await shot('21-meta-batida');
      told.length = 0; await actions.goal({ id: a.id, value: 30 }); await wait(2300); check('meta menor que o tempo já feito: não avisa', told.length === 0, JSON.stringify(told)); await actions.goal({ id: a.id, value: 7 }); check('meta fora da lista vira sem meta', a.goal === undefined);
      t.idleSeconds = () => 900; await wait(2300); t.idleSeconds = () => 0; await wait(2300); check('volta ao PC: diz quanto tempo ficou fora', told.length === 1 && told[0].title === 'Você voltou' && /15 min/.test(told[0].body), JSON.stringify(told));
      told.length = 0; await actions.set({ key: 'backNote', value: false }); t.idleSeconds = () => 900; await wait(2300); t.idleSeconds = () => 0; await wait(2300); check('aviso da volta desligado: nada', told.length === 0); await actions.set({ key: 'backNote', value: true });
      Object.assign(t, real); [d.days, d.idleDays] = JSON.parse(was); await actions.set({ key: 'goal', value: 0 }); await click('nav [data-page=ajustes]'); await wait(300); await js(`document.querySelector('[data-change=goal]').scrollIntoView({ block: 'center' })`); await shot('22-ajustes-metas');
      await js(`open({ kind: 'app', id: ${JSON.stringify(a.id)} })`); await wait(400); check('meta na folha do programa', await js(`!!document.querySelector('#sheet [data-goalof]')`)); await shot('23-folha-programa'); await js('closeSheet()'); await wait(400);
      // A window of another program, only for the test.
      const { BrowserWindow, screen } = require('electron'), title = 'TESTE mira', ps = `Add-Type -A System.Windows.Forms; $f = New-Object Windows.Forms.Form; $f.Text = '${title}'; $f.StartPosition = 'Manual'; $f.SetBounds(200, 150, 500, 350); $f.Add_MouseDown({ $f.Text = 'CLICADA' }); $f.Show(); $f.Hide(); $f.Show(); $f.Activate(); [Windows.Forms.Application]::Run($f)`;
      const kid = require('child_process').spawn('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true, stdio: 'ignore' });
      const PS = /\\powershell\.exe$/i; for (let i = 0; i < 40 && !PS.test((t.at(300, 300) || {}).path || ''); i++) await wait(250);
      const hit = t.at(300, 300); check('mira: lê a janela embaixo do ponto', !!hit && PS.test(hit.path) && hit.state === 'ok', JSON.stringify(hit));
      const n = d.apps.length, run = actions.pickWindow(), veil = async () => { for (let i = 0; i < 40; i++) { const w = BrowserWindow.getAllWindows().find((x) => /pick\.html/.test(x.webContents.getURL()) && x.isVisible() && x.getBounds().x === 0 && x.getBounds().y === 0); if (w && !w.webContents.isLoading()) return w; await wait(100); } };
      let w = await veil(); check('mira: o Tikko some e o véu cobre as telas', !!w && !win().isVisible() && BrowserWindow.getAllWindows().filter((x) => /pick\.html/.test(x.webContents.getURL())).length === screen.getAllDisplays().length);
      const send = (type, x, y, button) => w.webContents.sendInputEvent({ type, x, y, button, clickCount: 1 }), at = screen.screenToDipPoint({ x: 300, y: 300 });
      send('mouseMove', Math.round(at.x), Math.round(at.y)); await wait(700);
      check('mira: moldura e nome do programa', await w.webContents.executeJavaScript(`!document.querySelector('#frame').hidden && document.querySelector('#tag').textContent === 'powershell'`), await w.webContents.executeJavaScript(`document.querySelector('#tag').textContent`)); await shot('24-mira', w);
      send('mouseDown', Math.round(at.x), Math.round(at.y), 'left'); const name = await Promise.race([run, wait(5000)]);
      check('mira: um clique adiciona o programa e o Tikko volta', name === 'powershell' && d.apps.length === n + 1 && PS.test(d.apps[n].path) && win().isVisible() && !mira.active(), String(name));
      check('mira: a janela não recebeu o clique', kid.exitCode === null && t.at(300, 300) !== null && !BrowserWindow.getAllWindows().some((x) => /pick\.html/.test(x.webContents.getURL())));
      win().hide(); const again = actions.pickWindow(); w = await veil(); send('mouseMove', Math.round(at.x) + 5, Math.round(at.y)); await wait(600);
      check('mira: programa que já está na lista', await w.webContents.executeJavaScript(`document.querySelector('#frame').className === 'no' && /já está na lista/.test(document.querySelector('#tag').textContent)`));
      send('mouseDown', Math.round(at.x), Math.round(at.y), 'left'); await wait(500); check('mira: clicar nele não faz nada', mira.active() && d.apps.length === n + 1);
      w.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' }); check('mira: Esc cancela', (await Promise.race([again, wait(3000).then(() => 'preso')])) === null && !mira.active());
      win().showInactive(); const third = actions.pickWindow(); w = await veil(); send('mouseDown', 40, 40, 'right'); check('mira: botão direito cancela', (await Promise.race([third, wait(3000).then(() => 'preso')])) === null); kid.kill();
      await actions.remove({ id: d.apps[n].id }); await wait(300);
      // Feedback box: opens from About, over the app's own dialog styles. Nothing is sent here.
      await click('nav [data-page=ajustes]'); await wait(300);
      if (process.env.CONTA_DIR) for (const lang of ['pt', 'en']) { await actions.set({ key: 'lang', value: lang }); await wait(300); await click('#about [data-feedback]'); for (let i = 0; i < 20 && !(await js(`!!document.querySelector('.fb7[open]')`)); i++) await wait(100); await wait(500); check('feedback abre em ' + lang, await js(`(() => { const f = document.querySelector('.fb7'), r = f && f.getBoundingClientRect(); return !!f && f.open && getComputedStyle(f).opacity === '1' && r.width > 300 && r.height > 250 && f.querySelector('h3').textContent === '${lang === 'pt' ? 'Enviar feedback' : 'Send feedback'}'; })()`)); await shot('25-feedback-' + lang); await js(`document.querySelector('.fb7').close()`); await wait(200); }
      await actions.set({ key: 'lang', value: 'pt' }); await js(`document.querySelector('#about').scrollIntoView()`); await shot('26-sobre');
    }

    const t = require('./core/track');
    let fg = null, idle = -1, open = [];
    try { fg = t.foreground(); idle = t.idleSeconds(); open = t.openApps(); } catch (e) { out.fail.push('leitura do Windows: ' + e.message); }
    out.windows = { foreground: fg, idle, openApps: open.length };
    check('lê ausência do Windows', idle >= 0);
    // "What's new" after an update, and the thank-you icon in the center
    await js(`closeSheet(); document.activeElement.blur(); 0`); d.config.news = 'x'; await js(`S.news = ['Uma coisa <b>nova</b>', 'Outra']; showNews(); 0`); await wait(500);
    check('o que mudou: abre com a lista, sem virar HTML, e só uma vez', await js(`document.querySelector('#sheet').open && document.querySelectorAll('#sheet .news li').length === 2 && !document.querySelector('#sheet .news li b') && ['OK', 'Done'].includes(document.querySelector('#sheet .foot .btn').textContent)`) && d.config.news === ''); await shot('novidades'); await js(`closeSheet(); 0`); await wait(300);
    check('obrigado: ícone no centro', await js(`(() => { const x = document.createElement('dialog'); x.className = 'fb7'; x.innerHTML = '<div class="thanks"><svg viewBox="0 0 52 52"></svg><h3>a</h3></div>'; document.body.append(x); x.showModal(); const s = x.querySelector('svg').getBoundingClientRect(), b = x.getBoundingClientRect(), off = Math.abs(s.left + s.width / 2 - b.left - b.width / 2); x.remove(); return off < 2; })()`));
    { const keep = d.apps.length; if (!keep) d.apps.push({ id: 'c:\\teste\\y.exe', path: 'C:\\Teste\\y.exe', name: 'Exemplo TESTE', total: 0, idle: 0 });
      await js(`(async () => { S = { ...(await call('state')), packaged: true }; page = 'hoje'; render(); })()`); await wait(300); const was = await js(`!!document.querySelector('#askStart')`); await shot('abrir-com-windows');
      await js(`document.querySelector('[data-act=startNo]')?.click(); 0`); await wait(400); check('abrir com o Windows: pergunta uma vez, e "Agora não" encerra', was && d.config.askedStart === true && d.config.autoStart === false && await js(`(() => { S.packaged = true; render(); return !document.querySelector('#askStart'); })()`));
      if (!keep) d.apps.pop(); }
    if (process.env.TIKKO_PRINTS) { // page screenshots: sample programs and times only
      win().webContents.send = () => {};
      const clock = require('./core/clock'), ex = JSON.parse(process.env.TIKKO_PRINTS), hoje = new Date(); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
      d.apps.length = 0; for (const b of clock.BOXES) d[b] = {}; d.idleSince = '';
      for (const [name, exe, , ] of ex) { clock.add(d, exe, name); }
      for (let i = 0; i < 150; i++) { const day = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - i), k = clock.dayKey(day); if (i && day.getDay() === 0) continue; d.days[k] = {}; d.idleDays[k] = {}; d.apps.forEach((x, n) => { const [, , h, o] = ex[n], t = Math.round(h * 3600 * (0.55 + rnd() * 0.8)), q = Math.round(o * 3600 * (0.3 + rnd())); d.days[k][x.id] = t; d.idleDays[k][x.id] = q; x.total = (x.total || 0) + t; x.idle = (x.idle || 0) + q; }); }
      for (const x of d.apps) await iconOf(x.path);
      for (const lang of ['en', 'pt']) { d.config.lang = lang; d.config.bar = true; d.config.barOpacity = 100; d.config.barSize = 'm'; d.config.barCorner = 'tr';
        for (const [pg, file, kind] of [['hoje', 'today'], ['resumo', 'summary-week', 'week'], ['resumo', 'summary-month', 'month'], ['resumo', 'summary-year', 'year'], ['barra', 'bar'], ['ajustes', 'settings']]) {
          await js(`(async () => { const s = await call('state'); S = { ...s, update: null, updatedTo: '' }; const a = S.apps[0].id; S.live.active = a; S.live.why = 'active'; page = '${pg}'; ${kind ? `per = { kind: '${kind}', at: '' }; await loadSum();` : ''} render(); $('#form').scrollTop = 0; document.activeElement.blur(); })()`);
          await shot(`print-${lang}-${file}`);
          if (kind === 'week') { await js(`document.querySelectorAll('.col')[1].dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))`); await shot(`print-${lang}-${file}-dica`); await js(`document.querySelector('.chart .tip').hidden = true; acts.color({ id: R.apps[1].id })`); await shot(`print-${lang}-cores`); await js('closeSheet()'); }
        }
      }
    }
  } catch (e) { if (e !== 'fim') out.fail.push('teste quebrou: ' + (e.stack || e)); }
  fs.writeFileSync(path.join(dir, 'resultado.json'), JSON.stringify(out, null, 2));
  quit();
};
