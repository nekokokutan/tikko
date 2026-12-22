'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
let S = null;        // app state sent by the main process
let page = 'hoje';
let sheet = null;    // open sheet: { kind, ... }
let rec = null;      // shortcut being recorded: 'pause' | 'bar'

// Spring animation: computes the curve and hands it to CSS.
(() => {
  const k = 420, c = 34, w0 = Math.sqrt(k), z = c / (2 * w0), wd = w0 * Math.sqrt(1 - z * z), T = 0.36, pts = [];
  for (let i = 0; i <= 40; i++) { const t = (i / 40) * T; pts.push((1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t))).toFixed(4)); }
  pts[40] = 1;
  document.documentElement.style.setProperty('--spring', `linear(${pts.join()})`);
  document.documentElement.style.setProperty('--t', T + 's');
})();

// ---------------------------------------------------------------- texts
const TXT = {
  min: ['Minimizar', 'Minimize'], max: ['Maximizar', 'Maximize'], rest: ['Restaurar', 'Restore'], fecharJ: ['Fechar', 'Close'],
  bandejaT: ['Fechar não desliga', 'Closing does not quit'], bandejaP: ['O Tikko continua ligado perto do relógio. Para sair de vez, use o ícone da bandeja ou Ajustes.', 'Tikko keeps running next to the clock. To quit for good, use the tray icon or Settings.'], entendi: ['Entendi', 'Got it'],
  sair: ['Sair do Tikko', 'Quit Tikko'], sairS: ['Fecha de vez e para de contar.', 'Closes for good and stops counting.'], sairB: ['Sair', 'Quit'],
  fb: ['Enviar feedback', 'Send feedback'], fbP: ['Contar o que achei', 'Tell us what you think'],
  por: ['Criado por nekokokutan', 'Created by nekokokutan'], gratis: ['Grátis', 'Free'], autoUp: ['Atualizar sozinho', 'Update by itself'], autoUpS: ['Baixa e instala quando o PC está parado.', 'Downloads and installs while the PC is idle.'], novidades: ['Novidades', "What's new"], atualizarPara: ['Atualizar para', 'Update to'], nadaConta: ['Nada contando agora', 'Nothing counting now'],
  baixandoT: ['Baixando a versão', 'Downloading version'], podeUsar: ['Pode continuar usando. O Tikko reabre sozinho quando terminar.', 'You can keep using it. Tikko reopens by itself when done.'], esconder: ['Esconder', 'Hide'], prontaT: ['Atualização pronta', 'Update ready'], prontaP: ['Reinicie o Tikko para passar para a versão', 'Restart Tikko to move to version'], reiniciar: ['Reiniciar agora', 'Restart now'], baixandoPill: ['Baixando', 'Downloading'], reiniciarPill: ['Reiniciar para atualizar', 'Restart to update'],
  tentar: ['Tentar de novo', 'Try again'], atualizadoPara: ['Atualizado para a', 'Updated to'],
  hoje: ['Hoje', 'Today'], resumo: ['Resumo', 'Summary'], barra: ['Barrinha', 'Floating bar'], ajustes: ['Ajustes', 'Settings'],
  mostrar: ['Mostrar a barrinha', 'Show the floating bar'], onde: ['Onde fica', 'Where it sits'], ondeN: ['Clique num canto da prévia. Você também pode arrastar a barrinha com o mouse para qualquer lugar.', 'Click a corner in the preview. You can also drag the bar anywhere with the mouse.'], livre: ['Você arrastou a barrinha. Clique num canto para voltar.', 'You dragged the bar. Click a corner to snap it back.'],
  monitor: ['Monitor', 'Display'], tamanho: ['Tamanho', 'Size'], tS: ['Pequena', 'Small'], tM: ['Média', 'Medium'], tL: ['Grande', 'Large'], opacidade: ['Opacidade', 'Opacity'], aparencia: ['Aparência', 'Appearance'],
  cTL: ['Canto de cima, à esquerda', 'Top left corner'], cTR: ['Canto de cima, à direita', 'Top right corner'], cBL: ['Canto de baixo, à esquerda', 'Bottom left corner'], cBR: ['Canto de baixo, à direita', 'Bottom right corner'], barDica: ['A seta abre a lista de programas. Dois cliques abrem o Tikko.', 'The arrow opens the program list. Double-click opens Tikko.'],
  contando: ['Contando', 'Counting'], pausado: ['Pausado', 'Paused'], fora: ['Nenhum programa da lista em uso', 'No listed program in use'],
  pausar: ['Pausar', 'Pause'], retomar: ['Retomar', 'Resume'], adicionar: ['Adicionar programa', 'Add program'],
  vazioT: ['Escolha o que contar', 'Choose what to count'], vazioP: ['Adicione os programas que você usa. O Tikko conta o tempo enquanto cada um estiver na frente, e separa quando você não está mexendo.', 'Add the programs you use. Tikko counts time while each one is in front, and keeps apart the time you are not using it.'],
  outros: ['Outros', 'Others'], corDe: ['Cor', 'Color'], corPadrao: ['Voltar ao padrão', 'Back to default'], verdeAgua: ['Verde-água', 'Teal'], laranja: ['Laranja', 'Orange'], azul: ['Azul', 'Blue'], amarelo: ['Amarelo', 'Yellow'], rosa: ['Rosa', 'Pink'], verde: ['Verde', 'Green'], violeta: ['Violeta', 'Violet'], vermelho: ['Vermelho', 'Red'],
  meta: ['Meta por dia', 'Daily goal'], metaDia: ['Meta do dia', 'Daily goal'], metaDiaS: ['Tempo ativo somado de todos os programas.', 'Active time of all programs added up.'], semMeta: ['Sem meta', 'No goal'], metaBatida: ['Meta batida', 'Goal reached'],
  volta: ['Avisar quando eu voltar', 'Tell me when I come back'], voltaS: ['Depois de 10 minutos ou mais fora do PC.', 'After 10 minutes or more away from the PC.'], avisos: ['Metas e avisos', 'Goals and notices'],
  mira: ['Clicar na janela', 'Click its window'], adicionado: ['Adicionado', 'Added'],
  outroPC: ['Em outro PC', 'On another PC'], todosPCs: ['O tempo some em todos os PCs da sua conta.', 'The time goes away on every PC of your account.'],
  programas: ['Programas', 'Programs'], ativo: ['Ativo', 'Active'], ocioso: ['Ocioso', 'Idle'], total: ['Total', 'Total'], inicio: ['Desde o início', 'All time'],
  oQueE: ['Ocioso: na frente, sem mouse nem teclado por mais de', 'Idle: in front, with no mouse or keyboard for over'], ociosoOff: ['O tempo ocioso está desligado nos Ajustes: tudo conta como ativo.', 'Idle time is off in Settings: everything counts as active.'],
  abertos: ['Abertos agora', 'Open now'], nenhumAberto: ['Nenhum programa novo aberto agora.', 'No new program open right now.'], procurar: ['Procurar no computador…', 'Browse this computer…'],
  cancelar: ['Cancelar', 'Cancel'], fechar: ['Fechar', 'Close'], ok: ['OK', 'Done'], nome: ['Nome', 'Name'],
  zerar: ['Zerar tempo', 'Reset time'], remover: ['Remover da lista', 'Remove from list'],
  zerarT: ['Zerar o tempo?', 'Reset the time?'], zerarP: ['Apaga todo o tempo contado deste programa. Não dá para desfazer.', 'Deletes all time counted for this program. This cannot be undone.'], zerarY: ['Zerar', 'Reset'],
  removerT: ['Remover da lista?', 'Remove from the list?'], removerP: ['O programa sai da lista e o tempo dele é apagado. Não dá para desfazer.', 'The program leaves the list and its time is deleted. This cannot be undone.'], removerY: ['Remover', 'Remove'],
  week: ['Semana', 'Week'], month: ['Mês', 'Month'], year: ['Ano', 'Year'], antes: ['Período anterior', 'Previous period'], seguinte: ['Próximo período', 'Next period'],
  nadaweek: ['Nada contado nesta semana.', 'Nothing counted this week.'], nadamonth: ['Nada contado neste mês.', 'Nothing counted this month.'], nadayear: ['Nada contado neste ano.', 'Nothing counted this year.'],
  porDia: ['Ativo por dia', 'Active per day'], porMes: ['Ativo por mês', 'Active per month'], soTotal: ['Mês antigo: ficou só o total, sem os dias.', 'Older month: only the total is kept, not the days.'], desde: ['O tempo ocioso começou a ser contado em', 'Idle time started being counted on'],
  barrinha: ['Barrinha na tela', 'Floating bar'], barrinhaS: ['Mostra o tempo por cima das janelas, sem pegar o foco.', 'Shows the time above other windows, without taking focus.'],
  telaCheia: ['Esconder em tela cheia', 'Hide in full screen'], telaCheiaS: ['A barrinha sai da frente de jogos e vídeos e volta sozinha.', 'The bar gets out of the way of games and videos and comes back by itself.'],
  limite: ['Contar como ocioso depois de', 'Count as idle after'], limiteS: ['Tempo sem mexer no mouse nem no teclado.', 'Time without using the mouse or keyboard.'],
  o15: ['15 segundos', '15 seconds'], o60: ['1 minuto', '1 minute'], o300: ['5 minutos', '5 minutes'], o0: ['Nunca', 'Never'],
  atalhos: ['Atalhos de teclado', 'Keyboard shortcuts'], atalhosN: ['Opcionais. Funcionam com qualquer programa na frente, então escolha uma combinação que você não usa em outro lugar.', 'Optional. They work with any program in front, so pick a combination you do not use elsewhere.'],
  kPause: ['Pausar e retomar', 'Pause and resume'], kBar: ['Mostrar e esconder a barrinha', 'Show and hide the bar'], nenhum: ['Nenhum', 'None'], aperte: ['Aperte…', 'Press…'], limpar: ['Limpar', 'Clear'],
  kErr: ['Outro programa já usa essa combinação.', 'Another program already uses this combination.'],
  geral: ['Geral', 'General'], iniciar: ['Abrir junto com o Windows', 'Open with Windows'], iniciarS: ['Começa escondido, perto do relógio.', 'Starts hidden, next to the clock.'], iniciarDev: ['Vale só no Tikko instalado.', 'Only works in the installed Tikko.'],
  idioma: ['Idioma', 'Language'],
  secoes: ['Seções', 'Sections'], recusada: ['Há uma versão nova, mas ela não passou na conferência de segurança. Nada foi baixado.', 'There is a new version, but it failed the security check. Nothing was downloaded.'], naoGravou: ['Não consegui gravar o tempo. Confira o espaço no disco.', 'Could not save the time. Check your disk space.'],
  outrosApps: ['Conheça nossos outros apps', 'Our other apps'], sobre: ['Sobre', 'About'], versao: ['Versão', 'Version'], procurarAt: ['Procurar atualização', 'Check for updates'], emDia: ['Você já está na versão mais nova.', 'You already have the latest version.'],
  comecar: ['Contar também depois de reiniciar o PC?', 'Keep counting after the PC restarts?'], comecarS: ['O Tikko abre junto com o Windows e fica na bandeja.', 'Tikko opens with Windows and stays in the tray.'], agoraNao: ['Agora não', 'Not now'], ligar: ['Ligar', 'Turn on'],
  atualizou: ['Atualizado. Veja o que chegou.', 'Updated. See what is new.'],
  novaT: ['Versão nova do Tikko', 'New Tikko version'], novaS: ['disponível', 'available'], atualizar: ['Atualizar agora', 'Update now'], depois: ['Depois', 'Later'], pular: ['Pular esta versão', 'Skip this version'], baixando: ['Baixando…', 'Downloading…'], mudou: ['O que mudou', 'What changed'],
};
// Tooltips: the practical effect of each option.
const TIPS = {
  cor: ['A cor deste programa no gráfico, só do tempo ativo. Clique para trocar.', 'The color of this program in the chart, active time only. Click to change it.'],
  corOutros: ['No gráfico, ele está somado em Outros. Clique para dar uma cor só dele.', 'In the chart, it is added to Others. Click to give it its own color.'],
  ativo: ['O programa estava na frente e você usando o mouse ou o teclado. Programa aberto atrás de outro não conta.', 'The program was in front and you were using the mouse or keyboard. A program open behind another does not count.'],
  ocioso: ['O programa continuou na frente, mas sem mouse nem teclado. Um render no After com você olhando entra aqui.', 'The program stayed in front with no mouse or keyboard. A render in After while you watch goes here.'],
  total: ['Ativo e ocioso somados: todo o tempo em que o programa ficou na frente.', 'Active and idle added up: all the time the program was in front.'],
  porDia: ['Média só dos dias em que algo foi contado. Dia sem uso não puxa o número para baixo.', 'Average of only the days with something counted. Days off do not pull the number down.'],
  porMes: ['Média só dos meses em que algo foi contado.', 'Average of only the months with something counted.'],
  pausar: ['Para de contar tudo, ativo e ocioso, até você retomar. Continua pausado mesmo se fechar e abrir o Tikko.', 'Stops counting everything, active and idle, until you resume. It stays paused even if you close and reopen Tikko.'],
  mostrar: ['Uma tirinha com o programa em uso e o tempo ativo de hoje. Clicar nela não tira você do programa em que está.', 'A small strip with the program in use and its active time today. Clicking it does not take you out of your program.'],
  telaCheia: ['O tempo continua sendo contado enquanto a barrinha está escondida.', 'Time keeps being counted while the bar is hidden.'],
  limite: ['Até chegar nesse tempo, ficar parado ainda conta como ativo. Em "Nunca", tudo conta como ativo.', 'Until that time is reached, being still counts as active. With "Never", everything counts as active.'],
  iniciar: ['Desligado, o tempo só começa a contar depois que você abre o Tikko.', 'When off, time only starts counting after you open Tikko.'],
  zerar: ['Apaga o tempo de hoje, dos dias passados e do Resumo só deste programa. Ele continua na lista.', 'Deletes the time from today, past days and the Summary for this program only. It stays on the list.'],
  autoUp: ['Espera dois minutos sem mouse nem teclado, e nunca no meio de um jogo ou vídeo em tela cheia. O tempo contado é guardado antes. Desligado, ele só avisa.', 'Waits for two minutes without mouse or keyboard, never during a full screen game or video. Counted time is saved first. When off, it only tells you.'],
  meta: ['O Tikko avisa uma vez por dia quando o tempo ativo chega nela. A contagem continua.', 'Tikko tells you once a day when active time gets there. Counting goes on.'],
  volta: ['Diz quanto tempo você ficou fora. Só aparece se um programa da lista estava contando quando você saiu.', 'Says how long you were away. Only shows if a program on the list was counting when you left.'],
  mira: ['O Tikko se esconde, e você clica em qualquer janela aberta. O programa dela entra na lista sem receber o clique.', 'Tikko hides and you click any open window. Its program goes on the list without getting the click.'],
  pular: ['Não avisa mais sobre esta versão. A próxima aparece normalmente.', 'No more notices about this version. The next one shows up as usual.'],
};
// In the narrow sidebar the tooltip is the tab name; in the wide one the name is already visible.
window.tipText = (k, el) => (k === 'outro' ? el.dataset.text : k === 'nav' ? (el.querySelector('span').offsetWidth ? '' : el.getAttribute('aria-label')) : TIPS[k] ? TIPS[k][en() ? 1 : 0] : '');
const en = () => S && S.config.lang === 'en';
const T = (k) => (TXT[k] ? TXT[k][en() ? 1 : 0] : k);

async function call(name, args) {
  const r = await window.app.call(name, args);
  if (!r.ok) throw Object.assign(new Error(r.error), { kind: r.kind });
  return r.data;
}
let toastGone, toastTimer;
function toast(t) {
  const e = $('#toast');
  if (e.matches(':popover-open')) e.hidePopover();
  e.showPopover(); e.textContent = t; e.getBoundingClientRect(); e.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 2800);
  clearTimeout(toastGone); toastGone = setTimeout(() => e.hidePopover(), 3400);
}

// ---------------------------------------------------------------- rendering
const I = (d) => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const W = (d) => `<svg viewBox="0 0 12 12" aria-hidden="true">${d}</svg>`;
const WIN = { min: W('<path d="M1.5 6h9"/>'), max: W('<rect x="2" y="2" width="8" height="8" rx="1.8"/>'), rest: W('<rect x="1.5" y="3.5" width="7" height="7" rx="1.6"/><path d="M4 1.5h5a1.5 1.5 0 0 1 1.5 1.5v5"/>'), x: W('<path d="M2 2l8 8M10 2l-8 8"/>') };
const LOGO = '../../build/icon.png';
const ICONS = {
  hoje: I('<circle cx="9" cy="9" r="6.600"/><path d="M9 5.200V9l2.600 1.600"/>'),
  resumo: I('<path d="M3.500 14.500v-4M7.200 14.500v-8M10.800 14.500v-6M14.500 14.500V4"/>'),
  barra: I('<rect x="2" y="3" width="14" height="9.500" rx="1.800"/><path d="M6.500 15.500h5"/><path d="M9.500 6h4" stroke-width="2"/>'),
  ajustes: I('<path d="M2.500 5.500h6M12.500 5.500h3M2.500 12.500h3M9.500 12.500h6"/><circle cx="10.500" cy="5.500" r="2"/><circle cx="7.500" cy="12.500" r="2"/>'),
  fechar: I('<path d="m5 5 8 8M13 5l-8 8"/>'),
  seta: I('<path d="m7 4 5 5-5 5"/>'),
  mais: I('<path d="M9 3.500v11M3.500 9h11"/>'),
  pausa: I('<path d="M6.500 4.500v9M11.500 4.500v9"/>'),
  play: I('<path d="M6 4.200v9.600l7.500-4.800z"/>'),
};
const hms = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const hm = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`; };
const sw = (on, act, data, label, dis) => `<button type="button" class="switch" role="switch" aria-checked="${!!on}" data-act="${act}" ${data} aria-label="${esc(label)}" ${dis ? 'disabled' : ''}></button>`;
const ico = (a) => `<span class="ico" data-path="${esc(a.path || '')}">${a.icon ? `<img src="${esc(a.icon)}" alt="">` : esc((a.name || '?')[0].toUpperCase())}</span>`;
// Active, idle and total always come in this order.
const COLS = ['ativo', 'ocioso', 'total'];
const cells = (a, f, on = '') => `<span class="n on ${on === 'a' ? 'b' : ''}">${f(a.active)}</span><span class="n ${on === 'i' ? 'on b' : ''}">${f(a.idle)}</span><span class="n">${f(a.active + a.idle)}</span>`;
const colHead = () => COLS.map((k) => `<span class="n" data-tip="${k}">${T(k)}</span>`).join('');
const GOALS = [0, 15, 30, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720], gl = (m) => (m ? hm(m * 60).replace(/ 00min$/, '') : T('semMeta'));
const goalPick = (v, attr, label) => `<select ${attr} aria-label="${esc(label)}">${GOALS.map((g) => `<option value="${g}" ${v === g ? 'selected' : ''}>${gl(g)}</option>`).join('')}</select>`;
const goalText = (a) => (!a.goal ? '' : timeOf(a.id).active >= a.goal * 60 ? `${T('metaBatida')}: ${gl(a.goal)}` : `${T('meta')}: ${gl(a.goal)}`);
const dayGoal = () => { const g = S.config.goal; return g ? Math.min(100, Math.floor((S.live.day.active / (g * 60)) * 100)) : 0; };
const idleNote = () => (S.config.idleLimit ? `${T('oQueE')} ${T('o' + S.config.idleLimit)}.` : T('ociosoOff'));
const liveOf = (id) => (S.live.active !== id ? '' : S.live.why === 'idle' ? 'i' : 'a');
const ZERO = { active: 0, idle: 0, all: 0, allIdle: 0 }, timeOf = (id) => S.live.t[id] || ZERO, allOf = (id) => ({ active: timeOf(id).all, idle: timeOf(id).allIdle });
const PAGES = ['hoje', 'resumo', 'barra', 'ajustes'];

// ---------------------------------------------------------------- summary
let per = { kind: 'week', at: '' }, R = null; // period being viewed ('' = current) and the summary sent by the app
const dateOf = (k) => { const [y, m = 1, d = 1] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const dt = (k, o) => dateOf(k).toLocaleDateString(en() ? 'en-US' : 'pt-BR', o);
const mon = (k) => dt(k, { month: 'short' }).replace('.', '');
function when(r) {
  const [y1, m1, d1] = r.from.split('-').map(Number), [y2, m2, d2] = r.to.split('-').map(Number), year = new Date().getFullYear();
  if (r.kind === 'year') return String(y1);
  if (r.kind === 'month') { const t = `${dt(r.from, { month: 'long' })}${en() ? ' ' : ' de '}${y1}`; return t[0].toUpperCase() + t.slice(1); }
  const y = y1 !== y2, tail = y || y2 !== year;
  if (en()) return `${mon(r.from)} ${d1}${y ? `, ${y1}` : ''} to ${m1 === m2 ? '' : mon(r.to) + ' '}${d2}${tail ? `, ${y2}` : ''}`;
  return m1 === m2 ? `${d1} a ${d2} de ${mon(r.to)}${tail ? ` de ${y2}` : ''}` : `${d1} de ${mon(r.from)}${y ? ` de ${y1}` : ''} a ${d2} de ${mon(r.to)}${tail ? ` de ${y2}` : ''}`;
}
const brief = (s) => (s >= 3600 ? `${Math.round(s / 3600)}h` : hm(s)); // short label for the year columns
// Colors: the same across the Summary. 0 to 7 = palette (tikko.css); "x" = Others.
const CORES = ['verdeAgua', 'laranja', 'azul', 'amarelo', 'rosa', 'verde', 'violeta', 'vermelho'];
const hue = (a) => (a.other ? 'x' : a.color), dot = (h) => `<i style="background:var(--c${h})"></i>`;
const who = (id) => S.apps.find((x) => x.id === id) || S.far.find((x) => x.id === id), nameOf = (id) => (who(id) || {}).name || ''; // far: programs counted on another PC of the account
// Segments of a bar, always in palette order: each program (active time only), with the smaller ones merged into Others.
function parts(b) {
  const own = R.apps.filter((a) => !a.other && b.by[a.id]).sort((x, y) => x.color - y.color).map((a) => ({ h: a.color, name: nameOf(a.id), v: b.by[a.id] }));
  const rest = R.apps.filter((a) => a.other).reduce((s, a) => s + (b.by[a.id] || 0), 0);
  return rest ? [...own, { h: 'x', name: T('outros'), v: rest }] : own;
}
function stack(b, high) {
  const all = [...parts(b).map((p) => ({ v: p.v, c: `var(--c${p.h})` })), ...(b.idle ? [{ v: b.idle, c: 'var(--idle)' }] : [])], sum = b.active + b.idle, room = Math.max(all.length, high - 2 * (all.length - 1));
  return all.reverse().map((p) => `<i style="height:${Math.max(1, Math.round((p.v / sum) * room))}px;background:${p.c}"></i>`).join('');
}
function chart(r) {
  const max = Math.max(1, ...r.bars.map((b) => b.active + b.idle)), month = r.kind === 'month', H = 118;
  // Month bars are too thin for a number each: uses two scale lines instead.
  const top = month ? [1200, 3600, 7200, 14400, 21600, 28800, 43200, 57600, 86400].find((x) => x >= max) || max : max;
  const px = (s) => (s ? Math.max(2, Math.round((s / top) * H)) : 0);
  const foot = (b, i) => (r.kind === 'week' ? dt(b.date, { weekday: 'short' }).replace('.', '') : month ? (i === 0 || (i + 1) % 5 === 0 ? i + 1 : '') : mon(b.date));
  const cap = (b) => (month || b.future ? '' : b.active + b.idle ? (r.kind === 'year' ? brief : hm)(b.active + b.idle) : '–');
  const name = (b) => dt(b.date, r.kind === 'year' ? { month: 'long', year: 'numeric' } : { weekday: 'long', day: 'numeric', month: 'long' });
  return `<div class="chart ${r.kind}">${month ? `<div class="lines"><span>${hm(top).replace(' 00min', '')}</span><span>${hm(top / 2).replace(' 00min', '')}</span></div>` : ''}<div class="cols">${r.bars.map((b, i) => `<div class="col ${b.now ? 'now' : ''}" ${b.future ? '' : `data-bar="${i}" role="img" aria-label="${esc(`${name(b)}. ${parts(b).map((p) => `${p.name} ${hm(p.v)}, `).join('')}${T('ativo')} ${hm(b.active)}, ${T('ocioso')} ${hm(b.idle)}, ${T('total')} ${hm(b.active + b.idle)}`)}" data-name="${esc(name(b))}"`}><div class="bar"><b>${cap(b)}</b>${b.active + b.idle ? stack(b, px(b.active + b.idle)) : ''}</div><small>${foot(b, i)}</small></div>`).join('')}</div><div class="tip" hidden></div></div>`;
}
async function loadSum() {
  const q = per, r = await call('summary', q);
  if (q !== per) return false;
  const same = JSON.stringify(r) === JSON.stringify(R); R = r;
  if (r.now && per.at) per = { kind: per.kind, at: '' };
  return !same;
}
const drawSum = async () => { if (await loadSum() && page === 'resumo') render(); };
// Hovering a bar shows its numbers.
document.addEventListener('pointerover', (e) => {
  const t = $('.tip'); if (!t || !R) return;
  const c = e.target.closest('.col[data-bar]'); t.hidden = !c; if (!c) return;
  const b = R.bars[+c.dataset.bar];
  t.innerHTML = `<b>${esc(c.dataset.name)}</b>${parts(b).sort((x, y) => (x.h === 'x') - (y.h === 'x') || y.v - x.v).map((p) => `<span>${dot(p.h)}<u class="one">${esc(p.name)}</u></span><em>${hm(p.v)}</em>`).join('')}<span>${T('ativo')}</span><em>${hm(b.active)}</em><span><i class="o"></i>${T('ocioso')}</span><em>${hm(b.idle)}</em><span>${T('total')}</span><em>${hm(b.active + b.idle)}</em>`;
  const box = t.parentElement.getBoundingClientRect(), r = c.getBoundingClientRect(), w = t.offsetWidth, x = r.left - box.left;
  t.style.left = (x + r.width + 6 + w <= box.width ? x + r.width + 6 : x - w - 6) + 'px';
});

function status(l) {
  if (l.paused) return { on: false, text: T('pausado') };
  if (l.active) { const a = S.apps.find((x) => x.id === l.active); return { on: l.why !== 'idle', text: `${T(l.why === 'idle' ? 'ocioso' : 'contando')}: ${a ? a.name : ''}` }; }
  return { on: false, text: T('fora') };
}
const pages = {
  hoje() {
    if (!S.apps.length) return `<div class="empty"><img src="${LOGO}" alt=""><div><b>${T('vazioT')}</b><p>${T('vazioP')}</p></div><button class="btn main" data-act="addOpen">${T('adicionar')}</button></div>`;
    const st = status(S.live), d = S.live.day;
    return `<div class="hero"><small data-tip="ativo">${T('ativo')}</small><span class="clock" id="total">${hms(d.active)}</span><p><span class="dot ${st.on ? 'on' : ''}" id="dot"></span><span id="status" class="one">${esc(st.text)}</span></p>
        <div class="pair"><span data-tip="ocioso">${T('ocioso')} <b class="clock" id="dayIdle">${hms(d.idle)}</b></span><span data-tip="total">${T('total')} <b class="clock" id="dayAll">${hms(d.active + d.idle)}</b></span></div>${S.config.goal ? `<div class="goal" data-tip="meta"><div class="gbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${dayGoal()}" aria-label="${T('metaDia')}"><i id="goalB" style="width:${dayGoal()}%"></i></div><small id="goalN">${dayGoal() >= 100 ? T('metaBatida') : T('metaDia')}: ${gl(S.config.goal)}</small></div>` : ''}</div>
      ${S.packaged && !S.config.autoStart && !S.config.askedStart ? `<div class="card" id="askStart"><div class="row"><span class="grow"><span class="t">${T('comecar')}</span><span class="s">${T('comecarS')}</span></span><button class="btn" data-act="startNo">${T('agoraNao')}</button><button class="btn main" data-act="startYes">${T('ligar')}</button></div></div>` : ''}<div class="thead arrow"><h2>${T('programas')}</h2>${colHead()}</div><div class="card">${S.apps.map((a) => `<button class="row top" data-act="app" data-id="${esc(a.id)}">${ico(a)}<span class="grow"><span class="t one">${esc(a.name)}</span>${a.goal ? `<span class="s" data-goal="${esc(a.id)}">${goalText(a)}</span>` : ''}</span><span class="nums" data-t="${esc(a.id)}">${cells(timeOf(a.id), hms, liveOf(a.id))}</span><span class="seta">${ICONS.seta}</span></button>`).join('')}${S.far.filter((a) => timeOf(a.id).active + timeOf(a.id).idle).map((a) => `<div class="row top">${ico(a)}<span class="grow"><span class="t one">${esc(a.name)}</span><span class="s">${T('outroPC')}</span></span><span class="nums" data-t="${esc(a.id)}">${cells(timeOf(a.id), hms)}</span><span class="seta" style="visibility:hidden">${ICONS.seta}</span></div>`).join('')}</div>
      <p class="note">${idleNote()}</p>`;
  },
  resumo() {
    if (!R) return '';
    const nav = (k, at, d) => `<button class="wb nav" data-act="sumGo" data-k="${k}" data-at="${at}" ${at ? '' : 'disabled'} aria-label="${T(k)}">${I(d)}</button>`;
    const top = `<div class="sumbar"><div class="seg" role="group" aria-label="${T('resumo')}">${['week', 'month', 'year'].map((k) => `<button data-act="sumKind" data-k="${k}" class="${R.kind === k ? 'on' : ''}" aria-pressed="${R.kind === k}">${T(k)}</button>`).join('')}</div><span class="sp"></span>${nav('antes', R.prev, '<path d="m11 4-5 5 5 5"/>')}<b id="when" aria-live="polite">${esc(when(R))}</b>${nav('seguinte', R.next, '<path d="m7 4 5 5-5 5"/>')}</div>`;
    if (!R.apps.length) return `${top}<div class="card none">${T('nada' + R.kind)}</div>`;
    const stat = (k, v, c = '') => `<div data-tip="${k}"><small>${c ? `<i class="${c}"></i>` : ''}${T(k)}</small><b class="clock">${hm(v)}</b></div>`;
    return `${top}<div class="card"><div class="stats">${stat('ativo', R.active)}${stat('ocioso', R.idle, 'o')}${stat('total', R.active + R.idle)}${R.noDays ? '' : stat(R.kind === 'year' ? 'porMes' : 'porDia', R.avg)}</div>${R.noDays ? `<p class="note solo">${T('soTotal')}</p>` : chart(R)}</div>
      <p class="note">${idleNote()}${R.idleFrom ? ` ${T('desde')} ${dt(R.idleFrom, { day: 'numeric', month: 'numeric', year: 'numeric' })}.` : ''}</p>
      <div class="thead"><h2>${T('programas')}</h2>${colHead()}</div><div class="card">${R.apps.map((r) => { const a = who(r.id); return !a ? '' : `<div class="row top"><button class="cor" data-act="color" data-id="${esc(a.id)}" data-tip="${r.other ? 'corOutros' : 'cor'}" aria-label="${esc(`${T('corDe')}: ${a.name}`)}">${dot(hue(r))}</button>${ico(a)}<span class="grow"><span class="t one">${esc(a.name)}</span>${S.far.includes(a) ? `<span class="s">${T('outroPC')}</span>` : ''}</span><span class="nums">${cells(r, hm)}</span></div>`; }).join('')}</div>`;
  },
  barra() {
    const c = S.config, cur = c.barCorner, ds = S.displays;
    const spot = (k) => `<button class="spot ${k} ${cur === k ? 'on' : ''}" data-act="corner" data-c="${k}" aria-label="${T('c' + k.toUpperCase())}" aria-pressed="${cur === k}"><i></i></button>`;
    return `<div class="stage ${c.bar ? '' : 'off'}"><div class="screen">${['tl', 'tr', 'bl', 'br'].map(spot).join('')}</div></div>
      <div class="card"><div class="row top"><span class="grow" data-tip="mostrar"><span class="t">${T('mostrar')}</span><span class="s">${T('barrinhaS')}</span></span>${sw(c.bar, 'set', 'data-key="bar"', T('mostrar'))}</div></div>
      <h2>${T('onde')}</h2>
        ${ds.length > 1 ? `<div class="card"><div class="row"><span class="grow">${T('monitor')}</span><select data-change="barDisplay" aria-label="${T('monitor')}">${ds.map((d) => `<option value="${d.id}" ${(c.barDisplay || ds[0].id) === d.id ? 'selected' : ''}>${d.n} · ${d.w}×${d.h}</option>`).join('')}</select></div></div>` : ''}
      <p class="note">${cur === 'free' ? T('livre') : T('ondeN')}</p>
      <h2>${T('aparencia')}</h2><div class="card">
        <div class="row"><span class="grow">${T('tamanho')}</span><select data-change="barSize" aria-label="${T('tamanho')}">${['s', 'm', 'l'].map((v) => `<option value="${v}" ${c.barSize === v ? 'selected' : ''}>${T('t' + v.toUpperCase())}</option>`).join('')}</select></div>
        <div class="row"><span class="grow">${T('opacidade')}</span><input type="range" min="30" max="100" step="5" value="${c.barOpacity}" style="--p:${Math.round(((c.barOpacity - 30) / 70) * 100)}%" data-range="barOpacity" aria-label="${T('opacidade')}"><span class="val" id="opv">${c.barOpacity}%</span></div>
        <div class="row"><span class="grow" data-tip="telaCheia"><span class="t">${T('telaCheia')}</span><span class="s">${T('telaCheiaS')}</span></span>${sw(c.hideFullscreen, 'set', 'data-key="hideFullscreen"', T('telaCheia'))}</div></div>
      <p class="note">${T('barDica')}</p>`;
  },
  ajustes() {
    const c = S.config;
    const key = (k) => `<div class="row"><span class="grow"><span class="t">${T(k === 'pause' ? 'kPause' : 'kBar')}</span>${S.keyErr[k] ? `<span class="s" style="color:var(--red)">${T('kErr')}</span>` : ''}</span>${c.keys[k] && rec !== k ? `<button class="btn" data-act="keyClear" data-k="${k}">${T('limpar')}</button>` : ''}<button class="btn key ${rec === k ? 'rec' : ''}" data-act="keyRec" data-k="${k}">${rec === k ? T('aperte') : esc(c.keys[k] || T('nenhum'))}</button></div>`;
    return `<h2>${T('geral')}</h2><div class="card">
        <div class="row"><span class="grow" data-tip="limite"><span class="t">${T('limite')}</span><span class="s">${T('limiteS')}</span></span><select data-change="idleLimit" aria-label="${T('limite')}">${[15, 60, 300, 0].map((v) => `<option value="${v}" ${c.idleLimit === v ? 'selected' : ''}>${T('o' + v)}</option>`).join('')}</select></div>
        <div class="row"><span class="grow" data-tip="iniciar"><span class="t">${T('iniciar')}</span><span class="s">${S.packaged ? T('iniciarS') : T('iniciarDev')}</span></span>${sw(c.autoStart, 'set', 'data-key="autoStart"', T('iniciar'), !S.packaged)}</div>
        <div class="row"><span class="grow" data-tip="autoUp"><span class="t">${T('autoUp')}</span><span class="s">${T('autoUpS')}</span></span>${sw(S.config.autoUpdate, 'set', 'data-key="autoUpdate"', T('autoUp'))}</div>
        <div class="row"><span class="grow">${T('idioma')}</span><select data-change="lang" aria-label="${T('idioma')}"><option value="pt" ${c.lang === 'pt' ? 'selected' : ''}>Português</option><option value="en" ${c.lang === 'en' ? 'selected' : ''}>English</option></select></div></div>
      <h2>${T('avisos')}</h2><div class="card">
        <div class="row"><span class="grow" data-tip="meta"><span class="t">${T('metaDia')}</span><span class="s">${T('metaDiaS')}</span></span>${goalPick(c.goal, 'data-change="goal"', T('metaDia'))}</div>
        <div class="row"><span class="grow" data-tip="volta"><span class="t">${T('volta')}</span><span class="s">${T('voltaS')}</span></span>${sw(c.backNote, 'set', 'data-key="backNote"', T('volta'))}</div></div>
      <h2>${T('atalhos')}</h2><div class="card">${key('pause')}${key('bar')}</div><p class="note">${T('atalhosN')}</p>
      ${window.contaAjustes ? contaAjustes() : ''}<h2>${T('sobre')}</h2><div class="card" id="about"><img src="${LOGO}" alt=""><div class="grow"><b>Tikko ${esc(S.version)}${S.beta ? ' <i class="beta">beta</i>' : ''}</b><div>${T('por')}</div><div class="s">${T('gratis')}</div><button class="link" data-act="site">github.com/nekokokutan/tikko</button></div><div class="side2"><button class="btn" data-act="upCheck">${T('procurarAt')}</button>${window.contaFeedback ? `<button class="btn" data-feedback="idea">${T('fb')}</button>` : ''}</div></div>
      <h2>${T('outrosApps')}</h2><div class="card others">${S.others.map((o) => `<button data-act="other" data-id="${esc(o.id)}" data-tip="outro" data-name="${esc(o.name)}" data-text="${esc(o.text)}" aria-label="${esc(`${o.name}. ${o.text}`)}"><img src="../outros/${esc(o.id)}.png" alt="" draggable="false"></button>`).join('')}</div>
      <div class="card"><div class="row"><span class="grow"><span class="t">${T('sair')}</span><span class="s">${T('sairS')}</span></span><button class="btn red" data-act="quit">${T('sairB')}</button></div></div>`;
  },
};
const sheets = {
  add() {
    const l = sheet.list;
    return `<div class="head"><h3 id="sheet-title" class="grow">${T('adicionar')}</h3></div>
      <h4>${T('abertos')}</h4>${l == null ? '' : l.length ? `<div class="card pick">${l.map((a, i) => `<button class="row" data-act="addPick" data-i="${i}">${ico(a)}<span class="grow"><span class="t one">${esc(a.name)}</span><span class="s one">${esc(a.path)}</span></span></button>`).join('')}</div>` : `<p>${T('nenhumAberto')}</p>`}
      <div class="foot"><button class="btn" data-act="addPoint" data-tip="mira">${T('mira')}</button><button class="btn left" data-act="addBrowse">${T('procurar')}</button><button class="btn" data-act="close">${T('cancelar')}</button></div>`;
  },
  app() {
    const a = S.apps.find((x) => x.id === sheet.id);
    if (!a) return '';
    return `<div class="head">${ico(a)}<h3 id="sheet-title" class="one grow">${esc(a.name)}</h3></div>
      <div class="card tbl"><span></span>${colHead()}<i></i><span>${T('hoje')}</span><span class="nums" data-t="${esc(a.id)}">${cells(timeOf(a.id), hms)}</span><i></i><span>${T('inicio')}</span><span class="nums" data-all="${esc(a.id)}">${cells(allOf(a.id), hm)}</span></div><p class="note">${idleNote()}</p>
      <div class="card" style="margin-top:10px"><div class="row"><span class="grow" data-tip="meta">${T('meta')}</span>${goalPick(a.goal, `data-goalof="${esc(a.id)}"`, T('meta'))}</div></div>
      <label class="f"><span>${T('nome')}</span><input type="text" id="rename" value="${esc(a.name)}" maxlength="60"></label>
      <p class="s" style="margin:8px 2px 0">${esc(a.path)}</p>
      <div class="foot"><button class="btn red left" data-act="reset" data-tip="zerar" data-id="${esc(a.id)}">${T('zerar')}</button><button class="btn red" data-act="remove" data-id="${esc(a.id)}">${T('remover')}</button><button class="btn main" data-act="saveName" data-id="${esc(a.id)}">${T('ok')}</button></div>`;
  },
  color() {
    const a = who(sheet.id), r = R && R.apps.find((x) => x.id === sheet.id);
    if (!a || !r) return '';
    return `<div class="head">${ico(a)}<h3 id="sheet-title" class="one grow">${T('corDe')}: ${esc(a.name)}</h3></div>
      <div class="cores" role="group" aria-labelledby="sheet-title">${CORES.map((c, i) => `<button data-act="colorSet" data-i="${i}" class="${!r.other && r.color === i ? 'on' : ''}" aria-pressed="${!r.other && r.color === i}" aria-label="${T(c)}" style="background:var(--c${i})"></button>`).join('')}</div>
      <div class="foot"><button class="btn left" data-act="colorSet" data-i="" ${a.ownColor ? '' : 'disabled'}>${T('corPadrao')}</button><button class="btn main" data-act="close">${T('ok')}</button></div>`;
  },
  news() {
    return `<div class="uphead"><img src="${LOGO}" alt=""><div class="grow"><h3 id="sheet-title">Tikko ${esc(S.version)}</h3><p>${T('atualizou')}</p></div></div><div class="news"><div class="newsh"><b>${T('mudou')}</b>${window.contaFeedback ? `<button class="link" data-feedback="praise">${T('fbP')}</button>` : ''}</div><ul>${sheet.list.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>
      <div class="foot"><button class="btn main" data-act="close">${T('ok')}</button></div>`;
  },
  up() {
    const u = S.update;
    if (!u) return '';
    const news = u.changes.length ? `<div class="news"><div class="newsh"><b>${T('mudou')}</b>${window.contaFeedback ? `<button class="link" data-feedback="praise">${T('fbP')}</button>` : ''}</div><ul>${u.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>` : '';
    const head = (t, p) => `<div class="uphead"><img src="${LOGO}" alt=""><div class="grow"><h3 id="sheet-title">${t}</h3><p>${p}</p></div></div>`;
    if (u.busy) return `${head(`${T('baixandoT')} ${esc(u.version)}`, T('podeUsar'))}
      <div class="uprow"><div class="upbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.max(0, u.pct)}" id="pctB"><i id="pct" style="width:${Math.max(0, u.pct)}%"></i></div><span class="val" id="pctN">${Math.max(0, u.pct)}%</span></div>${news}
      <div class="foot"><button class="btn main" data-act="close">${T('esconder')}</button></div>`;
    return `${head(T('novaT'), `${esc(S.version)} → ${esc(u.version)}`)}${news}
      ${u.error ? `<p class="err" role="alert" style="margin-top:12px">${esc(u.error)}</p>` : ''}
      <div class="foot"><button class="btn left" data-act="upSkip" data-tip="pular">${T('pular')}</button><button class="btn" data-act="close">${T('depois')}</button><button class="btn main" data-act="upInstall">${u.error ? T('tentar') : T('atualizar')}</button></div>`;
  },
  tray() {
    return `<div class="head"><span class="ico"><img src="${LOGO}" alt="" style="width:40px;height:40px"></span><h3 id="sheet-title" class="grow">${T('bandejaT')}</h3></div><p>${T('bandejaP')}</p>
      <div class="foot"><button class="btn main" data-act="trayOk">${T('entendi')}</button></div>`;
  },
};

// Bottom of the sidebar: active time today, for the current program or all of them.
const npText = () => (S.live.why === 'idle' ? T('ocioso') + ' ' : '') + hms(S.live.active ? timeOf(S.live.active)[S.live.why === 'idle' ? 'idle' : 'active'] : S.live.day.active);
let shown = ''; // tab currently drawn
function render() {
  if (!S) return;
  const had = focused();
  document.documentElement.classList.toggle('max', !!S.maximized);
  $('#brand .beta').hidden = !S.beta;
  document.documentElement.lang = en() ? 'en' : 'pt-BR';
  patch($('#nav'), '<i id="mark"></i>' + PAGES.map((k, i) => `<button class="tab ${k === page ? 'on' : ''} ${k === 'ajustes' ? 'gap' : ''}" data-act="go" data-page="${k}" ${k === page ? 'aria-current="page"' : ''} data-tip="nav" aria-label="${T(k)}">${ICONS[k]}<span>${T(k)}</span></button>`).join(''));
  mark();
  const u = S.update, pill = $('#updPill');
  pill.className = u && (!u.skipped || u.busy) ? (u.busy ? 'on busy' : 'on') : '';
  if (u) {
    const pc = Math.max(0, u.pct), txt = u.busy ? `${T('baixandoPill')} ${pc}%` : `${T('atualizarPara')} ${u.version}`;
    pill.style.setProperty('--p', pc + '%');
    patch(pill, `<span>${esc(txt)}</span>${u.busy ? `<i class="fill"><b>${esc(txt)}</b></i>` : ''}${I('<path d="M9 3v9M5 8.5l4 4 4-4M4 15h10"/>')}`);
    pill.setAttribute('aria-label', txt);
  } else pill.innerHTML = '';
  const act = S.apps.find((x) => x.id === S.live.active), st = status(S.live);
  $('#np').setAttribute('aria-label', act ? act.name : S.live.paused ? T('pausado') : T('nadaConta'));
  patch($('#np'), `${act ? ico(act) : `<span class="ico">${S.live.paused ? ICONS.pausa : ICONS.hoje}</span>`}<div><b class="one">${esc(act ? act.name : S.live.paused ? T('pausado') : T('nadaConta'))}</b><small class="one" id="npT">${npText()}</small></div>`);
  const tools = page === 'hoje' && S.apps.length ? `<button class="btn" data-act="pause" data-tip="pausar">${S.live.paused ? T('retomar') : T('pausar')}</button><button class="btn main" data-act="addOpen">${T('adicionar')}</button><span class="gapw"></span>` : '';
  const wb = (k, act2, cls = '') => `<button class="wb ${cls}" data-act="${act2}" aria-label="${T(k)}">${WIN[k === 'fecharJ' ? 'x' : k]}</button>`;
  patch($('#bar'), `<h1>${T(page)}</h1><span class="sp"></span>${tools}${wb('min', 'winMin')}${wb(S.maximized ? 'rest' : 'max', 'winMax')}${wb('fecharJ', 'winClose', 'x')}`);
  $('#nav').setAttribute('aria-label', T('secoes'));
  const keep = $('#form').scrollTop;
  if (shown === page) patch($('#page'), pages[page]()); else { $('#page').innerHTML = pages[page](); shown = page; }
  $('#form').scrollTop = keep;
  if (sheet) drawSheet();
  refocus(had);
}
// Keeps the keyboard focus when the UI is redrawn.
const FKEYS = ['act', 'key', 'page', 'id', 'i', 'k', 'c', 'change', 'range'];
function focused() { const e = document.activeElement; if (!e || !e.dataset || !(e.dataset.act || e.dataset.change || e.dataset.range)) return null; return { box: e.closest('dialog, #side, #main'), sel: FKEYS.filter((k) => e.dataset[k] !== undefined).map((k) => `[data-${k}="${CSS.escape(e.dataset[k])}"]`).join('') }; }
function refocus(h) { if (!h || !h.box || !h.box.isConnected || (document.activeElement && document.activeElement !== document.body)) return; const e = h.box.querySelector(h.sel); if (e) e.focus({ preventScroll: true }); }
function drawSheet(focus) {
  const d = $('#sheet'), html = sheets[sheet.kind]();
  d.className = sheet.kind === 'up' ? 'up' : '';
  if (!html) return closeSheet();
  const typing = document.activeElement && document.activeElement.id === 'rename' ? document.activeElement.value : null;
  if (focus || !d.open) $('#sheet-body').innerHTML = html; else patch($('#sheet-body'), html);
  if (typing != null && $('#rename')) { $('#rename').value = typing; $('#rename').focus(); }
  if (!d.open) d.showModal();
  if (focus) ($('#sheet input') || $('#sheet .btn.main') || $('#sheet button')).focus();
}
function open(next) { sheet = next; drawSheet(true); }
function closeSheet() { sheet = null; const d = $('#sheet'); if (d.open) d.close(); }
function ask(title, text, yes) {
  return new Promise((res) => {
    $('#alert-body').innerHTML = `<h3 id="alert-title">${esc(title)}</h3><p>${esc(text)}</p><div class="foot"><button class="btn" value="n" autofocus>${T('cancelar')}</button><button class="btn red" value="y">${esc(yes)}</button></div>`;
    const d = $('#alert'); let ok = false;
    d.querySelectorAll('button').forEach((b) => (b.onclick = () => { ok = b.value === 'y'; d.close(); }));
    d.addEventListener('close', () => res(ok), { once: true });
    d.showModal();
  });
}

// ---------------------------------------------------------------- actions
const acts = {
  async sumKind(d) { per = { kind: d.k, at: per.at && R ? R.from : '' }; await drawSum(); },
  async sumGo(d) { per = { kind: per.kind, at: d.at }; await drawSum(); },
  go(d) { if (page === d.page) return; const down = PAGES.indexOf(d.page) > PAGES.indexOf(page); page = d.page; rec = null; render(); $('#form').scrollTop = 0; enter($('#page'), down); if (page === 'resumo') drawSum(); },
  close() { closeSheet(); },
  winMin: () => call('win', { op: 'min' }),
  winMax: () => call('win', { op: 'max' }),
  winClose() { if (!S.config.seenTray) return open({ kind: 'tray' }); return call('win', { op: 'close' }); },
  async trayOk() { closeSheet(); await call('win', { op: 'close', seen: true }); },
  quit: () => call('quit'),
  site: () => call('site'),
  other: (d) => call('other', { id: d.id }),
  pause: () => call('pause'),
  async addOpen() { open({ kind: 'add', list: null }); const mine = sheet; const l = await call('openApps'); if (sheet === mine) { sheet.list = l; drawSheet(); } },
  async addPick(d) { const a = sheet.list[+d.i]; await call('add', { path: a.path, name: a.name }); closeSheet(); },
  startNo: () => call('set', { key: 'askedStart', value: true }),
  async startYes() { await call('set', { key: 'autoStart', value: true }); await call('set', { key: 'askedStart', value: true }); },
  async addPoint() { closeSheet(); const n = await call('pickWindow'); if (n) toast(`${T('adicionado')}: ${n}`); },
  async addBrowse() { if (await call('browse')) closeSheet(); },
  app(d) { open({ kind: 'app', id: d.id }); },
  color(d) { open({ kind: 'color', id: d.id }); },
  async colorSet(d) { await call('color', { id: sheet.id, value: d.i === '' ? null : +d.i }); await loadSum(); render(); },
  async saveName(d) { const a = S.apps.find((x) => x.id === d.id), n = $('#rename').value.trim(); if (a && n && n !== a.name) await call('rename', { id: d.id, name: n }); closeSheet(); },
  async reset(d) { if (await ask(T('zerarT'), T('zerarP') + (S.signed ? ' ' + T('todosPCs') : ''), T('zerarY'))) { await call('reset', { id: d.id }); closeSheet(); } },
  async remove(d) { if (await ask(T('removerT'), T('removerP') + (S.signed ? ' ' + T('todosPCs') : ''), T('removerY'))) { closeSheet(); await call('remove', { id: d.id }); } },
  set(d, el) { return call('set', { key: d.key, value: el.getAttribute('aria-checked') !== 'true' }); },
  corner: (d) => call('set', { key: 'barCorner', value: d.c }),
  keyRec(d) { rec = rec === d.k ? null : d.k; render(); },
  async keyClear(d) { rec = null; await call('key', { which: d.k, accel: '' }); },
  async upCheck() { const r = await call('checkUpdate'); if (r === 'new') open({ kind: 'up' }); else toast(T(r === 'refused' ? 'recusada' : 'emDia')); },
  upOpen() { open({ kind: 'up' }); },
  async upSkip() { await call('skipUpdate'); closeSheet(); },
  upInstall: () => call('installUpdate'),
};
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  try { await acts[el.dataset.act](el.dataset, el); } catch (err) { toast(err.message); }
});
// Opacity: changes live while dragging, without redrawing the page (the slider would lose the mouse).
let rangeBusy = false;
document.addEventListener('input', async (e) => {
  const k = e.target.dataset && e.target.dataset.range;
  if (!k) return;
  $('#opv').textContent = e.target.value + '%'; e.target.style.setProperty('--p', Math.round(((e.target.value - 30) / 70) * 100) + '%');
  rangeBusy = true;
  try { await call('set', { key: k, value: +e.target.value }); } catch (err) { toast(err.message); } finally { rangeBusy = false; }
});
document.addEventListener('change', async (e) => {
  const of = e.target.dataset && e.target.dataset.goalof;
  if (of) { try { await call('goal', { id: of, value: +e.target.value }); } catch (err) { toast(err.message); } return; }
  const k = e.target.dataset && e.target.dataset.change;
  if (!k) return;
  try { await call('set', { key: k, value: e.target.value }); } catch (err) { toast(err.message); }
});
// Shortcut recording: needs Ctrl, Alt or Shift plus a key. Esc cancels.
const KEYNAMES = { ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' };
function accelOf(e) {
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return null;
  const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
  if (!mods.length) return '';
  let k = '';
  if (/^Key[A-Z]$/.test(e.code)) k = e.code.slice(3);
  else if (/^Digit[0-9]$/.test(e.code)) k = e.code.slice(5);
  else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(e.key)) k = e.key;
  else if (KEYNAMES[e.key]) k = KEYNAMES[e.key];
  else if (['Tab', 'Home', 'End', 'PageUp', 'PageDown', 'Insert', 'Delete'].includes(e.key)) k = e.key;
  else if (/^[`\-=[\]\\;',./]$/.test(e.key)) k = e.key;
  return k ? [...mods, k].join('+') : '';
}
document.addEventListener('keydown', async (e) => {
  if (rec) {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { rec = null; return render(); }
    const acc = accelOf(e);
    if (acc == null) return;
    const which = rec; rec = null;
    if (!acc) { render(); return toast(en() ? 'Use Ctrl, Alt or Shift with a key.' : 'Use Ctrl, Alt ou Shift junto com uma tecla.'); }
    try { await call('key', { which, accel: acc }); } catch (err) { toast(err.message); }
    return;
  }
  if (e.ctrlKey && !e.altKey && /^[1-4]$/.test(e.key) && !sheet) { e.preventDefault(); acts.go({ page: PAGES[+e.key - 1] }); }
  if (e.key === 'Enter' && e.target.closest('dialog') && !e.target.closest('button, select, .rec')) { const m = e.target.closest('dialog').querySelector('.btn.main:not(:disabled)'); if (m) { e.preventDefault(); m.click(); } }
}, true);
$('#sheet').addEventListener('close', () => { sheet = null; });
$('#sheet').addEventListener('cancel', (e) => { if (sheet && sheet.kind === 'up' && S.update && S.update.busy) e.preventDefault(); });

// Every second only the numbers change: the page is not redrawn, so focus is kept.
window.app.onTick((l) => {
  if (!S) return;
  const moved = l.active !== S.live.active || l.why !== S.live.why || l.paused !== S.live.paused;
  S.live = l;
  if (moved) { render(); if (page === 'resumo') drawSum(); return; }
  const np = $('#npT'); if (np) np.textContent = npText();
  for (const el of document.querySelectorAll('[data-t]')) el.innerHTML = cells(timeOf(el.dataset.t), hms, el.closest('.row') ? liveOf(el.dataset.t) : '');
  for (const el of document.querySelectorAll('[data-all]')) el.innerHTML = cells(allOf(el.dataset.all), hm);
  if (page === 'resumo' && !per.at && ++sumAge >= 20) { sumAge = 0; drawSum(); }
  if (page !== 'hoje' || !$('#total')) return;
  for (const el of document.querySelectorAll('[data-goal]')) { const a = S.apps.find((x) => x.id === el.dataset.goal), t = a ? goalText(a) : ''; if (el.textContent !== t) el.textContent = t; }
  if ($('#goalB')) { const g = dayGoal(); $('#goalB').style.width = g + '%'; $('#goalB').parentElement.setAttribute('aria-valuenow', g); $('#goalN').textContent = `${g >= 100 ? T('metaBatida') : T('metaDia')}: ${gl(S.config.goal)}`; }
  $('#total').textContent = hms(l.day.active); $('#dayIdle').textContent = hms(l.day.idle); $('#dayAll').textContent = hms(l.day.active + l.day.idle);
});
let sumAge = 0;
window.app.onPct((p) => { if (p < 0) return; const e = $('#pct'), n = $('#pctN'), b = $('#pctB'); if (e) e.style.width = p + '%'; if (n) n.textContent = p + '%'; if (b) b.setAttribute('aria-valuenow', p); const pill = $('#updPill'); if (S.update && S.update.busy) { S.update.pct = p; const t = `${T('baixandoPill')} ${p}%`; pill.style.setProperty('--p', p + '%'); pill.querySelectorAll('span, .fill b').forEach((x) => (x.textContent = t)); pill.setAttribute('aria-label', t); } });
// Icons arrive gradually: replaces only the image.
window.app.onIcon(({ path: p, url }) => {
  for (const l of [S && S.apps, sheet && sheet.list]) for (const a of l || []) if (a.path === p) a.icon = url;
  for (const e of document.querySelectorAll('.ico[data-path]')) if (e.dataset.path === p) { const i = new Image(); i.alt = ''; i.src = url; e.replaceChildren(i); }
});
window.app.onAskClose(() => { if (!sheet) acts.winClose(); });
window.app.onState((s) => { const was = S && S.update && S.update.busy; S = s; showNews();
  if (s.saveErr && !saveTold) toast(T('naoGravou')); saveTold = !!s.saveErr;
  if (was && s.update && s.update.error && !sheet) open({ kind: 'up' });
  if (s.updatedTo && !toldUpdated) { toldUpdated = true; toast(`${T('atualizadoPara')} ${s.updatedTo}`); } if (rangeBusy || document.activeElement?.dataset?.range) return; render(); if (page === 'resumo') drawSum(); });
// Waits for a free screen: never on top of another box.
function showNews() { if (!S.news || sheet || document.querySelector('dialog[open]')) return; const list = S.news; S.news = null; call('newsSeen'); open({ kind: 'news', list }); }
let toldUpdated = false, saveTold = false;
call('state').then((s) => { S = s; render(); showNews(); loadSum().catch(() => {}); if (s.updatedTo) { toldUpdated = true; toast(`${T('atualizadoPara')} ${s.updatedTo}`); } });

// Resize borders: the window is transparent, so the app changes its size.
document.querySelectorAll('.rz').forEach((h) => {
  h.addEventListener('pointerdown', (e) => { if (e.button) return; h.setPointerCapture(e.pointerId); window.app.rz({ op: 'start', edge: h.dataset.edge }); });
  h.addEventListener('pointermove', (e) => { if (h.hasPointerCapture(e.pointerId)) window.app.rz({ op: 'move' }); });
  const end = (e) => { if (h.hasPointerCapture(e.pointerId)) h.releasePointerCapture(e.pointerId); window.app.rz({ op: 'end' }); };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
});
