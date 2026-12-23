// Projects tab: time per file, clients, value of the hour and reports. The tab only exists while the option is on.
'use strict';
/* global S:writable, page:writable, sheet, wide, TXT, TIPS, ICONS, PAGES, LINES, LOGO, CORES, $, I, T, en, esc, call, toast, ask, open, closeSheet, drawSheet, render, withIcons, pages, sheets, acts, chart, when, hue, dot, ico, more, sw, hm, allOf */
Object.assign(TXT, {
  projetos: ['Projetos', 'Projects'], pjOferta: ['Contar também por projeto?', 'Count by project too?'], pjOfertaS: ['Mostra o tempo de cada arquivo aberto no After Effects, Premiere e Photoshop, e quanto cobrar. Fica só neste PC.', 'Shows the time of each file open in After Effects, Premiere and Photoshop, and how much to charge. It stays on this PC.'], pjContar: ['Contar', 'Count'],
  pjChave: ['Tempo por projeto', 'Time by project'], pjChaveS: ['Separa pelo arquivo aberto no After Effects, Premiere e Photoshop.', 'Split by the file open in After Effects, Premiere and Photoshop.'],
  pjApagar: ['Apagar tudo dos projetos', 'Delete everything about projects'], pjApagarT: ['Apagar tudo dos projetos?', 'Delete everything about projects?'], pjApagarP: ['Projetos, clientes e valores saem deste PC. O tempo de cada programa continua. Não dá para desfazer.', 'Projects, clients and rates leave this PC. Each program keeps its time. This cannot be undone.'], pjApagou: ['Projetos apagados.', 'Projects deleted.'], pjPulados: ['Projetos não registrados', 'Projects not recorded'],
  pjVazioT: ['Abra um projeto', 'Open a project'], pjVazioP: ['Trabalhe em um arquivo salvo no After Effects, Premiere ou Photoshop. O tempo dele aparece aqui sozinho.', 'Work on a saved file in After Effects, Premiere or Photoshop. Its time shows up here by itself.'], pjSemProg: ['Primeiro adicione o After Effects, o Premiere ou o Photoshop à sua lista de programas.', 'First add After Effects, Premiere or Photoshop to your list of programs.'],
  pjValor: ['Valor', 'Amount'], pjHora: ['Valor da hora', 'Hourly rate'], pjDefinir: ['Definir o valor da hora', 'Set the hourly rate'], pjPorHora: ['por hora', 'per hour'], pjRel: ['Relatório', 'Report'], pjSo: ['O valor é só do tempo em uso. O ocioso não é cobrado.', 'The amount covers time in use only. Idle time is not charged.'],
  pjSem: ['Sem cliente', 'No client'], pjCli: ['Cliente', 'Client'], pjNovo: ['Novo cliente', 'New client'], pjNovoN: ['Nome do cliente', 'Client name'], pjCriar: ['Criar', 'Create'], pjAgora: ['Contando agora', 'Counting now'], pjTodo: ['Programa inteiro', 'Whole program'], pjFora: ['Fora dos projetos', 'Outside the projects'],
  pjNearT: ['“{a}” é outra versão de “{b}”?', 'Is “{a}” another version of “{b}”?'], pjNearS: ['Se for, os dois tempos viram um só.', 'If so, both times become one.'], pjNao: ['São diferentes', 'They are different'], pjJuntar: ['Juntar', 'Join'], pjCom: ['Juntar com outro projeto', 'Join with another project'], pjEsc: ['Escolher', 'Choose'],
  pjJT: ['Juntar os dois?', 'Join them?'], pjJP: ['O tempo de “{a}” passa para “{b}”, e o arquivo continua contando nele. Não dá para separar depois.', 'The time of “{a}” goes to “{b}”, and the file keeps counting there. They cannot be split later.'],
  pjTira: ['Não registrar mais', 'Stop recording'], pjTiraT: ['Parar de registrar este projeto?', 'Stop recording this project?'], pjTiraP: ['O tempo dele é apagado e ele não aparece mais. Dá para voltar a contar nos Ajustes, mas o tempo apagado não volta.', 'Its time is deleted and it no longer shows up. You can count it again in Settings, but the deleted time does not come back.'],
  pjDelT: ['Apagar este projeto?', 'Delete this project?'], pjDelP: ['O tempo dele é apagado. Se você abrir o arquivo de novo, ele volta do zero. Não dá para desfazer.', 'Its time is deleted. If you open the file again, it starts from zero. This cannot be undone.'],
  pjCliDel: ['Apagar cliente', 'Delete client'], pjCliDelT: ['Apagar o cliente?', 'Delete the client?'], pjCliDelP: ['Os projetos dele continuam, em Sem cliente.', 'Its projects stay, under No client.'], pjProgs: ['Programas inteiros', 'Whole programs'], pjProgsP: ['Para o que não se divide por arquivo, como o Blender. O que já está em um projeto não é somado de novo.', 'For what is not split by file, like Blender. What is already in a project is not added again.'], pjAddProg: ['Somar um programa…', 'Add a program…'], pjTirar: ['Tirar', 'Remove'], pjTirarDe: ['Tirar do cliente', 'Remove from client'],
  pjMoeda: ['Moeda', 'Currency'], pjHoraN: ['Vale para todos os projetos, e também para o tempo já contado. Para cobrar diferente, clique no cliente ou no projeto.', 'Applies to every project, including time already counted. To charge differently, click the client or the project.'],
  pjDe: ['De quem', 'Who for'], pjPer: ['Período', 'Period'], pjClis: ['Clientes', 'Clients'], r_week: ['Esta semana', 'This week'], r_lweek: ['Semana passada', 'Last week'], r_month: ['Este mês', 'This month'], r_lmonth: ['Mês passado', 'Last month'], r_all: ['Tudo', 'Everything'], r_range: ['Escolher as datas', 'Pick the dates'], pjIni: ['Primeiro dia', 'First day'], pjFim: ['Último dia', 'Last day'],
  pjMostra: ['Mostrar valores', 'Show amounts'], pjEmit: ['Seu nome ou empresa', 'Your name or company'], pjOpc: ['Opcional', 'Optional'], pjPdf: ['Salvar em PDF', 'Save as PDF'], pjXls: ['Salvar em planilha', 'Save as spreadsheet'], pjNada: ['Nada contado nesse período.', 'Nothing counted in that period.'], pjSalvo: ['Salvo', 'Saved'], pjPasta: ['Mostrar na pasta', 'Show in folder'],
  m_BRL: ['Real (R$)', 'Brazilian real (R$)'], m_USD: ['Dólar (US$)', 'US dollar ($)'], m_EUR: ['Euro (€)', 'Euro (€)'], m_GBP: ['Libra (£)', 'Pound (£)'], m_JPY: ['Iene (¥)', 'Yen (¥)'],
});
Object.assign(TIPS, {
  pjChave: ['O Tikko lê só o nome do arquivo no título da janela. Não abre o arquivo, e o nome nunca sai deste PC.', 'Tikko only reads the file name in the window title. It does not open the file, and the name never leaves this PC.'],
  pjValor: ['Tempo em uso vezes o valor da hora de cada projeto, contando minutos inteiros.', 'Time in use times the hourly rate of each project, counting whole minutes.'],
  pjHora: ['Deixe vazio para usar o valor do cliente ou o padrão.', 'Leave it empty to use the client rate or the default one.'],
  pjCom: ['Para o arquivo que mudou de nome ou ganhou versões. A lista começa pelos nomes parecidos.', 'For a file that was renamed or has several versions. The list starts with similar names.'],
  pjTira: ['Apaga o tempo deste projeto e não conta mais. Ele vai para a lista de não registrados, nos Ajustes.', 'Deletes the time of this project and stops counting it. It goes to the not recorded list, in Settings.'],
});
ICONS.projetos = I('<path d="M2.500 6V4.700A1.700 1.700 0 0 1 4.200 3h2.600l1.700 2h5.300a1.700 1.700 0 0 1 1.700 1.700v6.600a1.700 1.700 0 0 1-1.700 1.700H4.200a1.700 1.700 0 0 1-1.700-1.700z"/><path d="M2.500 8.200h13"/>');

window.proj = (() => {
  let J = null, at = { kind: 'week', at: '' }, age = 0; // J: the period on the screen, in the same shape as the Summary
  const rep = { who: '', per: 'month', from: '', to: '', values: true, issuer: null, pre: null, saved: '', busy: false };
  const P = () => S.projects, lang = () => (en() ? 'en-US' : 'pt-BR'), cash = (n) => n.toLocaleString(lang(), { style: 'currency', currency: P().currency });
  const plain = (n) => (n == null ? '' : n.toLocaleString(lang(), { useGrouping: false, minimumFractionDigits: P().currency === 'JPY' ? 0 : 2, maximumFractionDigits: 2 }));
  const proj = (id) => P().projects.find((x) => x.id === id), cli = (id) => P().clients.find((x) => x.id === id), fill = (k, o) => T(k).replace(/\{(\w)\}/g, (_, x) => o[x]);
  async function load() {
    if (!S || !P().on) return; const q = at, r = await call('projSum', q); if (q !== at) return;
    const same = JSON.stringify(r) === JSON.stringify(J); J = r; if (r.now && at.at) at = { kind: at.kind, at: '' }; if (!same && page === 'projetos') render();
  }
  // The tab comes and goes with the option.
  function tabs() { const i = PAGES.indexOf('projetos'), on = P().on; if (on && i < 0) PAGES.splice(2, 0, 'projetos'); if (!on && i >= 0) { PAGES.splice(i, 1); if (page === 'projetos') page = 'hoje'; } }
  const tools = () => (P().any ? `<button class="btn" data-act="pjRate">${T('pjHora')}</button>${P().projects.some((p) => p.secs >= 60) || P().clients.length ? `<button class="btn main" data-act="pjReport">${T('pjRel')}</button>` : ''}<span class="gapw"></span>` : '');
  const offer = () => (!P().offer ? '' : `<div class="card" id="askProj"><div class="row"><span class="grow"><span class="t">${T('pjOferta')}</span><span class="s">${T('pjOfertaS')}</span></span><button class="btn" data-act="pjNo">${T('agoraNao')}</button><button class="btn main" data-act="pjYes">${T('pjContar')}</button></div></div>`);
  const settings = () => `<div class="row"><span class="grow" data-tip="pjChave"><span class="t">${T('pjChave')}</span><span class="s">${T('pjChaveS')}</span></span>${sw(P().on, 'pjSwitch', '', T('pjChave'))}</div>
    ${P().skip.length ? `<div class="row"><span class="grow">${T('pjPulados')}</span><button class="btn" data-act="pjSkips">${T('ver')} (${P().skip.length})</button></div>` : ''}${P().any ? `<div class="row"><span class="grow">${T('pjApagar')}</span><button class="btn red" data-act="pjWipe">${T('apagarB')}</button></div>` : ''}`;

  // ---------------------------------------------------------------- the tab
  const three = (a, b = '') => `<span class="n on ${b}">${hm(a.active)}</span><span class="n ${b}">${hm(a.idle)}</span><span class="n v on ${b}">${a.value ? cash(a.value) : '–'}</span>`;
  const add = (l) => l.reduce((s, a) => ({ active: s.active + a.mins * 60, idle: s.idle + a.idle, value: s.value + a.value }), { active: 0, idle: 0, value: 0 });
  function near() {
    const p = P().projects.find((x) => x.near && x.secs >= 60 && proj(x.near)); if (!p) return '';
    return `<div class="card" id="pjNear"><div class="row"><span class="grow"><span class="t">${esc(fill('pjNearT', { a: p.name, b: proj(p.near).name }))}</span><span class="s">${T('pjNearS')}</span></span><button class="btn" data-act="pjApart" data-id="${p.id}">${T('pjNao')}</button><button class="btn main" data-act="pjJoin" data-id="${p.id}" data-into="${p.near}">${T('pjJuntar')}</button></div></div>`;
  }
  const SPLIT = /\\(afterfx|adobe premiere[^\\]*|photoshop)[^\\]*\.exe$/i;
  function line(a) {
    const p = proj(a.id), app = a.app && S.apps.find((x) => 'app:' + x.id === a.id), sub = [a.app ? T(app && SPLIT.test(app.path) ? 'pjFora' : 'pjTodo') : p && p.ed, p && p.rate != null ? `${cash(p.rate)} ${T('pjPorHora')}` : ''].filter(Boolean).join(' · ');
    return `<button class="row top" data-act="${a.app ? 'pjApp' : 'pjOpen'}" data-id="${esc(a.id)}"><span class="cor">${dot(hue(a))}</span><span class="grow"><span class="t one">${esc(a.name)}</span><span class="s one">${P().active === a.id ? `<span class="dot on"></span>${T('pjAgora')}` : esc(sub)}</span></span><span class="nums">${three(a)}</span><span class="seta">${ICONS.seta}</span></button>`;
  }
  function group(c, list) {
    const k = 'pj' + (c ? c.id : ''), rows = (wide[k] ? list : list.slice(0, LINES)).map(line).join('') + more(list.length - LINES, k), rate = c && c.rate != null ? `<span class="s one">${cash(c.rate)} ${T('pjPorHora')}</span>` : '', sum = `<span class="nums">${three(add(list), 'b')}</span>`;
    const head = c ? `<button class="row top cli" data-act="pjClient" data-id="${c.id}"><span class="ico">${esc(c.name[0].toUpperCase())}</span><span class="grow"><span class="t one">${esc(c.name)}</span>${rate}</span>${sum}<span class="seta">${ICONS.seta}</span></button>`
      : P().clients.length ? `<div class="row cli"><span class="grow t">${T('pjSem')}</span>${sum}<span class="seta" style="visibility:hidden">${ICONS.seta}</span></div>` : '';
    return `<div class="card pj">${head}${rows}</div>`;
  }
  pages.projetos = () => {
    if (!P().projects.length && !P().clients.length) return `<div class="empty"><img src="${LOGO}" alt=""><div><b>${T('pjVazioT')}</b><p>${T(P().ready ? 'pjVazioP' : 'pjSemProg')}</p></div>${P().ready ? '' : `<button class="btn main" data-act="addOpen">${T('adicionar')}</button>`}</div>`;
    if (!J) { load().catch(() => {}); return ''; }
    const nav = (k, to, d) => `<button class="wb nav" data-act="pjGo" data-k="${k}" data-at="${to}" ${to ? '' : 'disabled'} aria-label="${T(k)}">${I(d)}</button>`, list = J.apps.filter((a) => a.active + a.idle >= 60 || a.id === P().active), have = new Set(P().clients.map((c) => c.id));
    const top = `<div class="sumbar"><div class="seg" role="group" aria-label="${T('pjPer')}">${['day', 'week', 'month', 'year'].map((k) => `<button data-act="pjKind" data-k="${k}" class="${J.kind === k ? 'on' : ''}" aria-pressed="${J.kind === k}">${T(k)}</button>`).join('')}</div><span class="sp"></span>${nav('antes', J.prev, '<path d="m11 4-5 5 5 5"/>')}<b id="when" aria-live="polite">${esc(when(J))}</b>${nav('seguinte', J.next, '<path d="m7 4 5 5-5 5"/>')}</div>`;
    const stat = (k, v, c = '') => `<div data-tip="${k}"><small>${c ? `<i class="${c}"></i>` : ''}${T(k)}</small><b class="clock">${v}</b></div>`;
    const board = !list.length ? `<div class="card none">${T('nada' + J.kind)}</div>` : `<div class="card"><div class="stats three">${stat('ativo', hm(J.mins * 60))}${stat('ocioso', hm(J.idle), 'o')}${P().rate || J.value ? stat('pjValor', cash(J.value)) : `<div><small>${T('pjValor')}</small><button class="link" data-act="pjRate">${T('pjDefinir')}</button></div>`}</div>${J.kind === 'day' || J.noDays ? '' : chart(J)}</div>`;
    const groups = [...P().clients.map((c) => [c, list.filter((a) => a.client === c.id)]), [null, list.filter((a) => !have.has(a.client))]].filter(([c, l]) => c || l.length).sort((a, b) => !a[0] - !b[0] || add(b[1]).active - add(a[1]).active);
    const head = `<div class="thead arrow"><h2>${T('projetos')}</h2><span class="n">${T('ativo')}</span><span class="n">${T('ocioso')}</span><span class="n v">${T('pjValor')}</span></div>`;
    return `${top}${near()}${board}<p class="note">${T('pjSo')}</p>${groups.length ? head + groups.map(([c, l]) => group(c, l)).join('') : ''}<div class="card"><button class="row more" data-act="pjNew">${T('pjNovo')}</button></div>`;
  };

  // ---------------------------------------------------------------- sheets
  // data-pf: a field that is stored as soon as it is left; see put().
  const text = (f, label, value, hint = '', tip = '') => `<label class="f"><span ${tip ? `data-tip="${tip}"` : ''}>${label}</span><input type="text" id="${f}" data-pf="${f}" value="${esc(value)}" placeholder="${esc(hint)}" maxlength="80" autocomplete="off"></label>`;
  const colors = (id) => { const r = J && J.apps.find((x) => x.id === id); return !r ? '' : `<div class="cores" role="group" aria-label="${T('corDe')}">${CORES.map((c, i) => `<button data-act="pjColor" data-i="${i}" class="${!r.other && r.color === i ? 'on' : ''}" aria-pressed="${!r.other && r.color === i}" aria-label="${T(c)}" style="background:var(--c${i})"></button>`).join('')}</div>`; };
  const stem = (n) => n.toLowerCase().replace(/[\s_.-]*(v?\d+|final|copy|c[oó]pia)[\s_.()-]*$/i, '').slice(0, 5), pick = (v, on, n) => `<option value="${esc(v)}" ${on ? 'selected' : ''}>${esc(n)}</option>`;
  const repBtn = (w) => `<button class="btn" data-act="pjReport" data-who="${w}">${T('pjRel')}</button>`;
  sheets.pjProj = () => {
    const p = proj(sheet.id); if (!p) return ''; const c = cli(p.client), r = (c ? c.rate : null) ?? P().rate, like = (x) => (stem(x.name) === stem(p.name) ? 0 : 1), rest = P().projects.filter((x) => x !== p).sort((a, b) => like(a) - like(b) || b.secs - a.secs), add2 = sheet.fresh;
    return `<div class="head"><h3 id="sheet-title" class="one grow">${esc(p.name)}</h3>${p.secs >= 60 ? repBtn('p:' + p.id) : ''}</div>
      <div class="card"><div class="row"><span class="grow">${T('pjCli')}</span><select data-pf="pClient" aria-label="${T('pjCli')}">${pick('', !p.client && !add2, T('pjSem'))}${P().clients.map((x) => pick(x.id, p.client === x.id && !add2, x.name)).join('')}${pick('+', add2, T('pjNovo') + '…')}</select></div>${add2 ? `<div class="row"><input type="text" id="pNewC" placeholder="${T('pjNovoN')}" aria-label="${T('pjNovoN')}" maxlength="80" autocomplete="off"><button class="btn" data-act="pjNewFor">${T('pjCriar')}</button></div>` : ''}
        ${rest.length ? `<div class="row"><span class="grow" data-tip="pjCom">${T('pjCom')}</span><select data-pf="pJoin" aria-label="${T('pjCom')}">${pick('', true, T('pjEsc'))}${rest.slice(0, 60).map((x) => pick(x.id, false, x.name)).join('')}</select></div>` : ''}</div>
      ${text('pName', T('nome'), p.name)}${text('pRate', T('pjHora'), plain(p.rate), r ? plain(r) : T('pjOpc'), 'pjHora')}${colors(p.id)}
      <div class="foot"><button class="btn red left" data-act="pjDel">${T('apagarB')}</button><button class="btn red" data-act="pjSkip" data-tip="pjTira">${T('pjTira')}</button><button class="btn main" data-act="pjOk">${T('ok')}</button></div>`;
  };
  sheets.pjClient = () => {
    const c = cli(sheet.id); if (!c) return ''; const mine = c.apps.map((id) => S.apps.find((a) => a.id === id)).filter(Boolean), rest = S.apps.filter((a) => !c.apps.includes(a.id) && allOf(a.id).active >= 60).sort((a, b) => allOf(b.id).active - allOf(a.id).active);
    return `<div class="head"><h3 id="sheet-title" class="one grow">${esc(c.name)}</h3>${repBtn('c:' + c.id)}</div>${text('cName', T('nome'), c.name)}${text('cRate', T('pjHora'), plain(c.rate), P().rate ? plain(P().rate) : T('pjOpc'), 'pjHora')}
      <h4 style="margin-top:18px">${T('pjProgs')}</h4><div class="card">${mine.map((a) => `<div class="row">${ico(a)}<span class="grow t one">${esc(a.name)}</span><button class="btn" data-act="pjAppOut" data-id="${esc(a.id)}">${T('pjTirar')}</button></div>`).join('')}${rest.length ? `<div class="row"><select class="grow" data-pf="cApp" aria-label="${T('pjProgs')}">${pick('', true, T('pjAddProg'))}${rest.slice(0, 60).map((a) => pick(a.id, false, a.name)).join('')}</select></div>` : ''}</div><p class="note">${T('pjProgsP')}</p>
      <div class="foot"><button class="btn red left" data-act="pjClientDel">${T('pjCliDel')}</button><button class="btn main" data-act="pjOk">${T('ok')}</button></div>`;
  };
  sheets.pjApp = () => { const a = S.apps.find((x) => 'app:' + x.id === sheet.id), c = a && P().clients.find((x) => x.apps.includes(a.id)); return !c ? '' : `<div class="head">${ico(a)}<h3 id="sheet-title" class="one grow">${esc(a.name)}</h3></div><p>${T('pjProgsP')}</p>${colors(sheet.id)}<div class="foot"><button class="btn red left" data-act="pjAppOut" data-id="${esc(a.id)}">${T('pjTirarDe')}</button><button class="btn main" data-act="close">${T('ok')}</button></div>`; };
  sheets.pjNew = () => `<div class="head"><h3 id="sheet-title" class="grow">${T('pjNovo')}</h3></div><label class="f"><span>${T('nome')}</span><input type="text" id="nName" maxlength="80" autocomplete="off"></label><div class="foot"><button class="btn" data-act="close">${T('cancelar')}</button><button class="btn main" data-act="pjCreate">${T('pjCriar')}</button></div>`;
  sheets.pjRate = () => `<div class="head"><h3 id="sheet-title" class="grow">${T('pjHora')}</h3></div><div class="two"><label class="f"><span>${T('pjValor')}</span><input type="text" id="rRate" data-pf="rRate" value="${P().rate ? plain(P().rate) : ''}" placeholder="${plain(0)}" maxlength="20" autocomplete="off"></label><label class="f"><span>${T('pjMoeda')}</span><select data-pf="rCur" aria-label="${T('pjMoeda')}">${['BRL', 'USD', 'EUR', 'GBP', 'JPY'].map((m) => pick(m, P().currency === m, T('m_' + m))).join('')}</select></label></div><p class="note">${T('pjHoraN')}</p><div class="foot"><button class="btn main" data-act="pjOk">${T('ok')}</button></div>`;
  sheets.pjSkips = () => (!P().skip.length ? '' : `<div class="head"><h3 id="sheet-title" class="grow">${T('pjPulados')}</h3></div><div class="card pick">${P().skip.map((n) => `<div class="row"><span class="grow t one">${esc(n)}</span><button class="btn" data-act="pjUnskip" data-id="${esc(n)}">${T('voltarC')}</button></div>`).join('')}</div><div class="foot"><button class="btn main" data-act="close">${T('ok')}</button></div>`);

  // ---------------------------------------------------------------- report
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function dates() {
    const n = new Date(), y = n.getFullYear(), m = n.getMonth(), d = n.getDate(), w = d - n.getDay(), f = (a, b) => ({ from: key(a), to: key(b) }), turn = rep.from && rep.to && rep.from > rep.to; // dates picked the other way round still work
    return { week: f(new Date(y, m, w), new Date(y, m, w + 6)), lweek: f(new Date(y, m, w - 7), new Date(y, m, w - 1)), month: f(new Date(y, m, 1), new Date(y, m + 1, 0)), lmonth: f(new Date(y, m - 1, 1), new Date(y, m, 0)), all: { from: '', to: '' }, range: turn ? { from: rep.to, to: rep.from } : { from: rep.from, to: rep.to } }[rep.per];
  }
  const order = () => ({ who: rep.who, ...dates(), values: rep.values && !!(rep.pre && rep.pre.value), issuer: rep.issuer ?? P().issuer });
  // Picked the other way round: put them in order on the screen too.
  const inOrder = () => { if (rep.from && rep.to && rep.from > rep.to) [rep.from, rep.to] = [rep.to, rep.from]; };
  async function preview() { inOrder(); const o = { who: rep.who, ...dates() }, q = JSON.stringify(o), r = await call('projPreview', o); if (q !== JSON.stringify({ who: rep.who, ...dates() })) return; rep.pre = r; if (sheet && sheet.kind === 'pjReport') drawSheet(); }
  sheets.pjReport = () => {
    const pre = rep.pre, none = !pre || !pre.mins, off = none || rep.busy ? 'disabled' : '', some = P().projects.filter((p) => p.secs >= 60).sort((a, b) => b.secs - a.secs), list = (title, l) => (l.length ? `<optgroup label="${T(title)}">${l.map(([v, n]) => pick(v, rep.who === v, n)).join('')}</optgroup>` : '');
    return `<div class="head"><h3 id="sheet-title" class="grow">${T('pjRel')}</h3></div><div class="card"><div class="row"><span class="grow">${T('pjDe')}</span><select data-pf="who" aria-label="${T('pjDe')}">${list('pjClis', P().clients.map((c) => ['c:' + c.id, c.name]))}${list('projetos', some.map((p) => ['p:' + p.id, p.name]))}</select></div>
        <div class="row"><span class="grow">${T('pjPer')}</span><select data-pf="per" aria-label="${T('pjPer')}">${['week', 'lweek', 'month', 'lmonth', 'all', 'range'].map((k) => pick(k, rep.per === k, T('r_' + k))).join('')}</select></div>${rep.per === 'range' ? `<div class="row dates"><input type="date" data-pf="from" value="${rep.from}" aria-label="${T('pjIni')}"><span>${en() ? 'to' : 'a'}</span><input type="date" data-pf="to" value="${rep.to}" aria-label="${T('pjFim')}"></div>` : ''}
        <div class="row"><span class="grow">${T('pjMostra')}</span>${!none && !pre.value ? `<button class="link" data-act="pjRate">${T('pjDefinir')}</button>` : sw(rep.values, 'pjValues', '', T('pjMostra'))}</div></div>
      ${text('issuer', T('pjEmit'), rep.issuer ?? P().issuer, T('pjOpc'))}
      <div class="card sumup">${none ? `<span>${pre ? T('pjNada') : ''}</span>` : `<b class="clock">${hm(pre.mins * 60)}</b>${rep.values && pre.value ? `<b class="clock">${cash(pre.value)}</b>` : ''}`}</div>${rep.saved ? `<p class="note" role="status">${T('pjSalvo')}: ${esc(rep.saved)} <button class="link" data-act="pjShow">${T('pjPasta')}</button></p>` : ''}
      <div class="foot"><button class="btn left" data-act="close">${T('fechar')}</button><button class="btn" data-act="pjSave" data-k="xlsx" ${off}>${T('pjXls')}</button><button class="btn main" data-act="pjSave" data-k="pdf" ${off}>${T('pjPdf')}</button></div>`;
  };

  // ---------------------------------------------------------------- actions
  async function store(e, was, name, args) { if (e.value === was) return; try { await call(name, args); } catch (err) { e.value = was; throw err; } }
  async function put(e) {
    const f = e.dataset.pf, v = e.value, id = sheet && sheet.id, p = proj(id), c = cli(id);
    if (f === 'pName' && p) { if (v.trim()) await store(e, p.name, 'projEdit', { id, name: v }); else e.value = p.name; }
    if (f === 'cName' && c) { if (v.trim()) await store(e, c.name, 'projClient', { id, name: v }); else e.value = c.name; }
    if (f === 'pRate' && p) await store(e, plain(p.rate), 'projEdit', { id, rate: v });
    if (f === 'cRate' && c) await store(e, plain(c.rate), 'projClient', { id, rate: v });
    if (f === 'rRate') await store(e, P().rate ? plain(P().rate) : '', 'projSet', { rate: v });
    if (f === 'rCur') await call('projSet', { currency: v });
    if (f === 'pClient') { sheet.fresh = v === '+'; if (!sheet.fresh) await call('projEdit', { id, client: v }); drawSheet(); if (sheet && sheet.fresh) $('#pNewC').focus(); }
    if (f === 'pJoin' && v) { e.value = ''; await join(id, v); }
    if (f === 'cApp' && v) { e.value = ''; await call('projApp', { prog: v, client: id }); }
    if (f === 'issuer') { rep.issuer = v; rep.saved = ''; }
    if (['who', 'per', 'from', 'to'].includes(f)) { rep[f] = v; rep.saved = ''; if (f === 'per' && v === 'range' && !rep.from) { const n = new Date(); rep.from = key(new Date(n.getFullYear(), n.getMonth(), 1)); rep.to = key(n); } drawSheet(); await preview(); }
  }
  const flush = async () => { const e = document.activeElement; if (e && e.dataset && e.dataset.pf && e.matches('input')) await put(e); }; // typed and confirmed with Enter
  async function join(id, into) { const a = proj(id), b = proj(into); if (!a || !b || !(await ask(T('pjJT'), fill('pjJP', { a: a.name, b: b.name }), T('pjJuntar')))) return; closeSheet(); await call('projMerge', { id, into }); }
  const sure = async (k, yes, name) => { const id = sheet.id; if (await ask(T(k + 'T'), T(k + 'P'), T(yes))) { closeSheet(); await call(name, { id }); } };
  document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.pf) put(e.target).catch((x) => toast(x.message)); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'pNewC') { e.preventDefault(); e.stopImmediatePropagation(); acts.pjNewFor().catch((x) => toast(x.message)); } }, true);
  Object.assign(acts, {
    async pjKind(d) { at = { kind: d.k, at: at.at && J ? J.from : '' }; await load(); },
    async pjGo(d) { at = { kind: at.kind, at: d.at }; await load(); },
    pjNo: () => call('projSet', { asked: true }),
    async pjYes() { await call('projSet', { on: true }); S = withIcons(await call('state')); render(); acts.go({ page: 'projetos' }); },
    pjSwitch: (d, el) => call('projSet', { on: el.getAttribute('aria-checked') !== 'true' }),
    async pjWipe() { if (await ask(T('pjApagarT'), T('pjApagarP'), T('apagarB'))) { await call('projWipe'); J = null; rep.who = ''; rep.issuer = null; toast(T('pjApagou')); } },
    pjSkips() { open({ kind: 'pjSkips' }); }, pjUnskip: (d) => call('projUnskip', { name: d.id }),
    pjOpen(d) { open({ kind: 'pjProj', id: d.id }); }, pjClient(d) { open({ kind: 'pjClient', id: d.id }); }, pjApp(d) { open({ kind: 'pjApp', id: d.id }); }, pjNew() { open({ kind: 'pjNew' }); }, pjRate() { open({ kind: 'pjRate' }); $('#rRate').select(); },
    async pjCreate() { await call('projClient', { name: $('#nName').value }); closeSheet(); },
    async pjNewFor() { await call('projEdit', { id: sheet.id, newClient: $('#pNewC').value }); if (!sheet) return; sheet.fresh = false; drawSheet(); },
    async pjOk() { await flush(); closeSheet(); },
    pjApart: (d) => call('projNear', { id: d.id }), pjJoin: (d) => join(d.id, d.into), pjAppOut: (d) => call('projApp', { prog: d.id, client: '' }),
    async pjColor(d) { await (sheet.kind === 'pjApp' ? call('projApp', { prog: sheet.id.slice(4), value: +d.i }) : call('projEdit', { id: sheet.id, value: +d.i })); await load(); if (sheet) drawSheet(); },
    pjDel: () => sure('pjDel', 'apagarB', 'projDrop'), pjSkip: () => sure('pjTira', 'pjTira', 'projSkip'), pjClientDel: () => sure('pjCliDel', 'apagarB', 'projClientDrop'),
    async pjReport(d) {
      const has = (w) => (w.startsWith('c:') ? cli(w.slice(2)) : proj(w.slice(2))), top = J && [...J.apps].sort((a, b) => b.active - a.active)[0], big = [...P().projects].sort((a, b) => b.secs - a.secs)[0];
      if (d.who) rep.who = d.who; else if (!has(rep.who)) rep.who = top && top.client ? 'c:' + top.client : top ? 'p:' + top.id : P().clients.length ? 'c:' + P().clients[0].id : 'p:' + big.id;
      rep.saved = ''; rep.pre = null; open({ kind: 'pjReport' }); await preview();
    },
    pjValues() { rep.values = !rep.values; rep.saved = ''; drawSheet(); }, pjShow: () => call('projShow'),
    async pjSave(d) { await flush(); rep.busy = true; rep.saved = ''; drawSheet(); try { rep.saved = (await call('projReport', { ...order(), format: d.k })) || ''; } finally { rep.busy = false; if (sheet && sheet.kind === 'pjReport') drawSheet(); } },
  });
  window.app.onTick(() => { if (page === 'projetos' && !at.at && ++age >= 20) { age = 0; load().catch(() => {}); } });
  window.app.onState(() => { load().catch(() => {}); if (sheet && sheet.kind === 'pjReport') preview().catch(() => {}); });
  return { get sum() { return J; }, load, tabs, tools, offer, settings };
})();
if (S) render();
