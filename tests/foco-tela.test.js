// The focus screens (src/ui/foco.js) drawn outside the app: every text exists in both languages, and nothing is left unfilled.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
function load(lang, focus, config = { restAfter: 0 }) {
  const c = { TXT: { cancelar: ['Cancelar', 'Cancel'] }, TIPS: {}, sheets: {}, acts: {}, window: {}, S: { live: { focus }, config }, sheet: null, document: { addEventListener() {} } };
  c.T = (k) => { if (!c.TXT[k]) throw new Error('texto faltando: ' + k); return c.TXT[k][lang === 'en' ? 1 : 0]; };
  c.esc = (s) => String(s); c.sw = (on) => `<switch ${on}>`; c.hm = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`; };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/ui/foco.js'), 'utf8').replace(/^'use strict';/, '') + '\n;this.out = { TXT, TIPS, sheets, window };', c);
  return c;
}
const V = (o) => ({ phase: 'work', wait: false, held: false, left: 2999, total: 3000, work: 50, rest: 10, chain: true, done: 2, ...o });
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('every text in Portuguese and English; tooltips from 20 to 190 letters', () => {
  const { TXT, TIPS } = load('pt', null);
  for (const [k, v] of Object.entries(TXT)) assert.ok(Array.isArray(v) && v.length === 2 && v.every((x) => x && !/[—→]/.test(x)), k);
  for (const [k, v] of Object.entries(TIPS)) for (const x of v) assert.ok(x.length >= 20 && x.length <= 190, `${k}: ${x.length}`);
});
test('the card in each state, as a person reads it', () => {
  const card = (lang, o) => strip(load(lang, V(o)).window.focoCard());
  assert.equal(card('pt', {}), 'Foco de 50 min 49:59 Depois, 10 min de pausa · Blocos de foco feitos hoje: 2 Pausar o foco Encerrar');
  assert.equal(card('pt', { phase: 'rest', left: 600, total: 600, done: 0 }), 'Pausa de 10 min 10:00 Depois, volta ao foco de 50 min Voltar ao foco agora Encerrar');
  assert.equal(card('pt', { held: true, chain: false, done: 0 }), 'Foco pausado 49:59 Depois, o Tikko espera você Continuar Encerrar');
  assert.equal(card('pt', { phase: 'rest', wait: true, left: 600, total: 600 }), 'Foco de 50 min feito Hora da pausa Blocos de foco feitos hoje: 2 Começar a pausa Encerrar');
  assert.equal(card('pt', { wait: true, done: 0 }), 'A pausa acabou Hora de voltar Começar o foco Encerrar');
  assert.equal(card('pt', { work: 90, rest: 15, left: 5400, total: 5400, done: 0 }), 'Foco de 1h 30min 1:30:00 Depois, 15 min de pausa Pausar o foco Encerrar');
  assert.equal(card('en', { phase: 'rest', wait: true, left: 600, total: 600 }), '50 min of focus done Break time Focus blocks done today: 2 Start the break End');
  assert.equal(load('pt', V({ phase: '' })).window.focoCard(), '');
  assert.match(load('pt', V({ left: 1500 })).window.focoCard(), /width:50%/, 'half of the block gone');
});
test('the start sheet and the Settings row', () => {
  for (const lang of ['pt', 'en']) {
    const c = load(lang, V({ phase: '' }), { restAfter: 90 }); c.sheet = { kind: 'focus', w: 50, r: 10, chain: true, free: false };
    const h = vm.runInContext('sheets.focus()', vm.createContext(c)); assert.doesNotMatch(h, /\{[wrn]\}|undefined/);
    assert.match(strip(h), lang === 'pt' ? /25 min 5 min de pausa 50 min 10 min de pausa 90 min 15 min de pausa Livre Você escolhe 50 min de foco, depois 10 min de pausa\./ : /50 min of focus, then a 10 min break\./);
    assert.match(c.window.focoAjustes(), /value="90" selected>1h 30min</);
  }
  const c = load('pt', V({ phase: '' })); c.sheet = { kind: 'focus', w: 30, r: 5, chain: false, free: true };
  assert.match(strip(vm.runInContext('sheets.focus()', vm.createContext(c))), /Tempo de foco .*Tempo de pausa .*30 min de foco, depois 5 min de pausa/);
  assert.equal(c.window.focoBtn(), '<button class="btn" data-act="focusOpen" data-tip="foco">Foco</button>');
  c.S.live.focus = V(); assert.equal(c.window.focoBtn(), '', 'hidden while a focus is on');
});
