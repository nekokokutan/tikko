'use strict';
// Focus blocks and the break reminder: texts, the start sheet, the card on Today and the row in Settings. Loaded after ui.js and uses its pieces.
/* global S, T, TXT, TIPS, esc, sw, call, open, sheet, sheets, acts, ask, drawSheet, closeSheet, hm, $ */
Object.assign(TXT, {
  foco: ['Foco', 'Focus'], focoT: ['Foco com pausas', 'Focus with breaks'],
  focoP: ['Trabalhe sem parar. No fim, o Tikko avisa a hora da pausa e depois a hora de voltar, sem som.', 'Work without stopping. At the end, Tikko tells you when to take a break and then when to come back, with no sound.'],
  dePausa: ['de pausa', 'break'], focoLivre: ['Livre', 'Custom'], focoEscolha: ['Você escolhe', 'You choose'], focoTempo: ['Tempo de foco', 'Focus time'], pausaTempo: ['Tempo de pausa', 'Break time'],
  focoResumo: ['{w} de foco, depois {r} de pausa. Repete até você encerrar.', '{w} of focus, then a {r} break. It repeats until you end it.'],
  seguir: ['Começar a próxima sozinho', 'Start the next one by itself'], seguirS: ['Desligado, o Tikko espera você tocar em Começar.', 'When off, Tikko waits for you to press Start.'],
  comecarF: ['Começar', 'Start'], blocos: ['Blocos de foco feitos hoje: {n}', 'Focus blocks done today: {n}'],
  focoDe: ['Foco de {w}', '{w} of focus'], pausaDe: ['Pausa de {r}', '{r} break'], focoPausado: ['Foco pausado', 'Focus paused'], focoFeito: ['Foco de {w} feito', '{w} of focus done'], pausaFeita: ['A pausa acabou', 'The break is over'],
  depoisPausa: ['Depois, {r} de pausa', 'Then a {r} break'], depoisFoco: ['Depois, volta ao foco de {w}', 'Then back to {w} of focus'], depoisEspera: ['Depois, o Tikko espera você', 'Then Tikko waits for you'],
  pausarF: ['Pausar o foco', 'Pause focus'], continuarF: ['Continuar', 'Continue'], encerrarF: ['Encerrar', 'End'], voltarF: ['Voltar ao foco agora', 'Back to focus now'],
  horaPausa: ['Hora da pausa', 'Break time'], horaVoltar: ['Hora de voltar', 'Time to come back'], comecarPausa: ['Começar a pausa', 'Start the break'], comecarFoco: ['Começar o foco', 'Start focusing'],
  encerrarT: ['Encerrar o foco?', 'End the focus?'], encerrarP: ['O bloco que está no meio não entra na conta de hoje.', 'The block in progress is not added to today.'],
  lembrete: ['Lembrete de pausa', 'Break reminder'], lembreteS: ['Um aviso sem som depois de muito tempo seguido no PC.', 'A silent notice after a long time in a row at the PC.'], desligado: ['Desligado', 'Off'],
});
Object.assign(TIPS, {
  foco: ['Blocos de trabalho com pausas curtas. O Tikko avisa no canto da tela, sem som, quando parar e quando voltar.', 'Work blocks with short breaks. Tikko tells you in the corner of the screen, with no sound, when to stop and when to come back.'],
  lembrete: ['Zera quando você fica 5 minutos longe do PC. Nunca aparece em jogo ou vídeo em tela cheia, nem durante um foco.', 'Starts over when you are away from the PC for 5 minutes. Never shows over a full screen game or video, or during a focus.'],
});
const FPLANS = [[25, 5], [50, 10], [90, 15]], FWORKS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90, 105, 120, 150, 180], FRESTS = [1, 2, 3, 5, 10, 15, 20, 25, 30, 45, 60];
const mins = (m) => (m < 60 ? `${m} min` : hm(m * 60).replace(/ 00min$/, '')), fill = (k, v) => T(k).replace('{w}', mins(v.work)).replace('{r}', mins(v.rest)).replace('{n}', v.done);
const left = (s) => { const m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const gone = (v) => (v.total ? Math.round((1 - v.left / v.total) * 1000) / 10 : 0);

// Start sheet: the plan last used comes chosen.
sheets.focus = () => {
  const f = sheet, v = S.live.focus || {}, on = (w, r) => !f.free && f.w === w && f.r === r;
  const pick = (k, list, cur) => `<select data-focus="${k}" aria-label="${T(k === 'w' ? 'focoTempo' : 'pausaTempo')}">${list.map((m) => `<option value="${m}" ${m === cur ? 'selected' : ''}>${mins(m)}</option>`).join('')}</select>`;
  return `<div class="head"><h3 id="sheet-title" class="grow">${T('focoT')}</h3></div><p>${T('focoP')}</p>
    <div class="fplans" role="group" aria-labelledby="sheet-title">${FPLANS.map(([w, r]) => `<button data-act="focusPlan" data-w="${w}" data-r="${r}" class="${on(w, r) ? 'on' : ''}" aria-pressed="${on(w, r)}"><b>${w} min</b><small>${mins(r)} ${T('dePausa')}</small></button>`).join('')}<button data-act="focusPlan" data-free="1" class="${f.free ? 'on' : ''}" aria-pressed="${!!f.free}"><b>${T('focoLivre')}</b><small>${T('focoEscolha')}</small></button></div>
    ${f.free ? `<div class="card fpick"><div class="row"><span class="grow">${T('focoTempo')}</span>${pick('w', FWORKS, f.w)}</div><div class="row"><span class="grow">${T('pausaTempo')}</span>${pick('r', FRESTS, f.r)}</div></div>` : ''}
    <p class="fsum" id="focusSum">${fill('focoResumo', { work: f.w, rest: f.r })}</p>
    <div class="card"><div class="row"><span class="grow"><span class="t">${T('seguir')}</span><span class="s">${T('seguirS')}</span></span>${sw(f.chain, 'focusChain', '', T('seguir'))}</div></div>
    ${v.done ? `<p class="note">${fill('blocos', v)}</p>` : ''}
    <div class="foot"><button class="btn" data-act="close">${T('cancelar')}</button><button class="btn main" data-act="focusStart">${T('comecarF')}</button></div>`;
};
Object.assign(acts, {
  focusOpen() { const v = S.live.focus || { work: 50, rest: 10, chain: true }; open({ kind: 'focus', w: v.work, r: v.rest, chain: v.chain, free: !FPLANS.some(([w, r]) => w === v.work && r === v.rest) }); },
  focusPlan(d) { if (d.free) sheet.free = true; else Object.assign(sheet, { free: false, w: +d.w, r: +d.r }); drawSheet(); },
  focusChain() { sheet.chain = !sheet.chain; drawSheet(); },
  async focusStart() { await call('focus', { op: 'start', work: sheet.w, rest: sheet.r, chain: sheet.chain }); closeSheet(); },
  focusHold: () => call('focus', { op: 'hold' }), focusResume: () => call('focus', { op: 'resume' }), focusGo: () => call('focus', { op: 'go' }), focusSkip: () => call('focus', { op: 'skip' }),
  async focusStop() { const v = S.live.focus; if (v.phase === 'work' && !v.wait && !(await ask(T('encerrarT'), T('encerrarP'), T('encerrarF')))) return; await call('focus', { op: 'stop' }); },
});
document.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.focus; if (!k || !sheet || sheet.kind !== 'focus') return; sheet[k] = +e.target.value; drawSheet(); });

// Button next to Pause on Today, while no focus is on.
window.focoBtn = () => (S.live.focus && S.live.focus.phase ? '' : `<button class="btn" data-act="focusOpen" data-tip="foco">${T('foco')}</button>`);
// Card on top of Today while a focus is on: time left in large type, what comes next and the buttons.
window.focoCard = () => {
  const v = S.live.focus; if (!v || !v.phase) return '';
  const work = v.phase === 'work', b = (act, k, cls = '') => `<button class="btn ${cls}" data-act="${act}">${T(k)}</button>`, stop = b('focusStop', 'encerrarF', 'red');
  const label = v.wait ? (work ? T('pausaFeita') : fill('focoFeito', v)) : v.held ? T('focoPausado') : fill(work ? 'focoDe' : 'pausaDe', v);
  const next = v.wait ? '' : !v.chain ? T('depoisEspera') : fill(work ? 'depoisPausa' : 'depoisFoco', v), done = v.done ? fill('blocos', v) : '';
  const btns = v.wait ? b('focusGo', work ? 'comecarFoco' : 'comecarPausa', 'main') + stop : v.held ? b('focusResume', 'continuarF', 'main') + stop : work ? b('focusHold', 'pausarF') + stop : b('focusSkip', 'voltarF') + stop;
  return `<div class="hero focus ${work ? 'work' : 'rest'}${v.held ? ' held' : ''}${v.wait ? ' wait' : ''}" id="focusCard"><small>${esc(label)}</small>
    ${v.wait ? `<b class="fbig">${T(work ? 'horaVoltar' : 'horaPausa')}</b>` : `<span class="clock" id="focusT" role="timer">${left(v.left)}</span><div class="gbar"><i id="focusB" style="width:${gone(v)}%"></i></div>`}
    ${next || done ? `<p>${[next, done].filter(Boolean).join(' · ')}</p>` : ''}<div class="fbtns">${btns}</div></div>`;
};
// Every second: only the numbers. A new phase, a pause or a new block redraws the page.
window.focoMoved = (a, b) => { const k = (x) => (x ? [x.phase, x.wait, x.held, x.done, x.work, x.rest, x.chain].join() : ''); return k(a.focus) !== k(b.focus); };
window.focoTick = (l) => { const v = l.focus, t = $('#focusT'), bar = $('#focusB'); if (!v || !t) return; t.textContent = left(v.left); if (bar) bar.style.width = gone(v) + '%'; };
// Settings, with the goals and notices: off by default.
window.focoAjustes = () => `<div class="row"><span class="grow" data-tip="lembrete"><span class="t">${T('lembrete')}</span><span class="s">${T('lembreteS')}</span></span><select data-change="restAfter" aria-label="${T('lembrete')}">${[0, 45, 60, 90, 120].map((m) => `<option value="${m}" ${S.config.restAfter === m ? 'selected' : ''}>${m ? mins(m) : T('desligado')}</option>`).join('')}</select></div>`;
