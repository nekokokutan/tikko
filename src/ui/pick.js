'use strict';
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), en = q.get('lang') === 'en';
const TX = en ? { t: 'Click the window of the program', s: 'Esc or right click cancels', have: 'already on the list', system: 'part of Windows', denied: 'Windows does not allow reading this one' }
  : { t: 'Clique na janela do programa', s: 'Esc ou botão direito cancela', have: 'já está na lista', system: 'faz parte do Windows', denied: 'o Windows não deixa ler este' };
document.documentElement.lang = en ? 'en' : 'pt-BR';
if (q.get('main')) { $('#help b').textContent = TX.t; $('#help span').textContent = TX.s; $('#help').hidden = false; }
let wait = null;
const send = (e) => { const p = { x: e.clientX, y: e.clientY }; if (!wait) requestAnimationFrame(() => { pick.move(wait); wait = null; }); wait = p; };
addEventListener('pointermove', send);
addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.button === 0) pick.click({ x: e.clientX, y: e.clientY }); else pick.cancel(); });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.key === 'Escape') pick.cancel(); });
pick.on((s) => {
  const f = $('#frame'); document.body.classList.toggle('on', !!s); f.hidden = !s; if (!s) return;
  f.className = s.state === 'ok' ? '' : 'no';
  const x = Math.max(3, s.x), y = Math.max(3, s.y); f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.width = Math.min(innerWidth - 3, s.x + s.w) - x + 'px'; f.style.height = Math.min(innerHeight - 3, s.y + s.h) - y + 'px';
  $('#tag').textContent = s.state === 'ok' ? s.name : [s.name, TX[s.state]].filter(Boolean).join(': ');
});
