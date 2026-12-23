'use strict';
const $ = (s) => document.querySelector(s);
const hms = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const PAUSE = '<svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor"><rect x="1.5" y="1" width="2.6" height="8" rx=".8"/><rect x="5.9" y="1" width="2.6" height="8" rx=".8"/></svg>';
const PLAY = '<svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor"><path d="M2.5 1.2v7.6a.5.5 0 0 0 .77.42l5.8-3.8a.5.5 0 0 0 0-.84l-5.8-3.8a.5.5 0 0 0-.77.42z"/></svg>';
window.bar.on((s) => {
  const en = s.lang === 'en';
  const on = s.name && !s.paused && s.why !== 'idle';
  const label = s.paused ? (en ? 'Paused' : 'Pausado') : s.why === 'idle' ? (en ? 'Idle' : 'Ocioso') : s.name || (en ? 'Today' : 'Hoje');
  $('#name').textContent = label;
  $('#name').className = on ? 'on' : '';
  $('#dot').className = on ? 'on' : '';
  $('#time').textContent = hms(s.secs);
  $('#pause').innerHTML = s.paused ? PLAY : PAUSE;
  $('#list').innerHTML = DOWN; $('#list').className = s.open ? 'open' : '';
  $('#list').setAttribute('aria-label', en ? 'Programs' : 'Programas');
  const rows = $('#rows');
  rows.replaceChildren(...(s.open ? (s.apps.length ? s.apps : [{ name: en ? 'No programs yet' : 'Nenhum programa ainda', secs: 0 }]).map((a) => { const d = document.createElement('div'); if (a.on) d.className = 'on'; const n = document.createElement('span'); n.textContent = a.name; const t = document.createElement('b'); t.textContent = hms(a.secs); d.append(n, t); return d; }) : []));
  // A focus is on: its phase and the time left take the place of the program.
  const f = s.focus; if (f && f.phase) { $('#name').textContent = f.wait ? (f.phase === 'rest' ? (en ? 'Break time' : 'Hora da pausa') : (en ? 'Time to come back' : 'Hora de voltar')) : f.held ? (en ? 'Focus paused' : 'Foco pausado') : f.phase === 'work' ? (en ? 'Focus' : 'Foco') : (en ? 'Break' : 'Pausa'); $('#name').className = 'on'; $('#dot').className = 'f ' + f.phase; $('#time').textContent = f.wait ? '' : `${Math.floor(f.left / 60)}:${String(f.left % 60).padStart(2, '0')}`; }
  $('#pause').setAttribute('aria-label', s.paused ? (en ? 'Resume' : 'Retomar') : (en ? 'Pause' : 'Pausar'));
});
const DOWN = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m2 3.8 3 3 3-3"/></svg>';
$('#pause').addEventListener('click', () => window.bar.pause());
$('#list').addEventListener('click', () => window.bar.list());
$('#top').addEventListener('dblclick', () => window.bar.open());
