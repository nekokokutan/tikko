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
  sitesDia: ['Sites', 'Sites'], hoje: ['Hoje', 'Today'], resumo: ['Resumo', 'Summary'], barra: ['Barrinha', 'Floating bar'], ajustes: ['Ajustes', 'Settings'],
  mostrar: ['Mostrar a barrinha', 'Show the floating bar'], onde: ['Onde fica', 'Where it sits'], ondeN: ['Clique num canto da prévia. Você também pode arrastar a barrinha com o mouse para qualquer lugar.', 'Click a corner in the preview. You can also drag the bar anywhere with the mouse.'], livre: ['Você arrastou a barrinha. Clique num canto para voltar.', 'You dragged the bar. Click a corner to snap it back.'],
  monitor: ['Monitor', 'Display'], tamanho: ['Tamanho', 'Size'], tS: ['Pequena', 'Small'], tM: ['Média', 'Medium'], tL: ['Grande', 'Large'], opacidade: ['Opacidade', 'Opacity'], aparencia: ['Aparência', 'Appearance'],
  cTL: ['Canto de cima, à esquerda', 'Top left corner'], cTR: ['Canto de cima, à direita', 'Top right corner'], cBL: ['Canto de baixo, à esquerda', 'Bottom left corner'], cBR: ['Canto de baixo, à direita', 'Bottom right corner'], barDica: ['A seta abre a lista de programas. Dois cliques abrem o Tikko.', 'The arrow opens the program list. Double-click opens Tikko.'],
  contando: ['Contando', 'Counting'], pausado: ['Pausado', 'Paused'], fora: ['Nenhum programa da lista em uso', 'No listed program in use'], foraTudo: ['Usando o Windows', 'Using Windows'], usoPorDia: ['Em uso por dia', 'In use per day'], usoPorMes: ['Em uso por mês', 'In use per month'], contaDesde: ['Contando desde', 'Counting since'],
  pausar: ['Pausar', 'Pause'], retomar: ['Retomar', 'Resume'], adicionar: ['Adicionar programa', 'Add program'],
  vazioT: ['Escolha o que contar', 'Choose what to count'], vazioP: ['Adicione os programas que você usa. O Tikko conta o tempo enquanto cada um estiver na frente, e separa quando você não está mexendo.', 'Add the programs you use. Tikko counts time while each one is in front, and keeps apart the time you are not using it.'],
  linha: ['Linha do tempo', 'Timeline'], verDia: ['Ver o dia', 'See the day'], day: ['Dia', 'Day'], nadaday: ['Nada contado neste dia.', 'Nothing counted this day.'], emUsoHoje: ['Em uso hoje', 'In use today'],
  emUso: ['Em uso', 'In use'], ligado: ['PC ligado', 'PC on'], parado: ['Ocioso', 'Idle'], ligou: ['Ligou às', 'On at'], desdeOntem: ['Ligado desde ontem', 'On since yesterday'], desligou: ['Desligou às', 'Off at'], desligado: ['PC desligado', 'PC off'], fechado: ['Tikko fechado', 'Tikko closed'], semNome: ['Sem registro', 'Not recorded'], fechadoN: ['O Tikko ficou fechado por', 'Tikko was closed for'],
  k_work: ['Trabalho', 'Work'], k_game: ['Jogo', 'Game'], k_video: ['Vídeo', 'Video'], k_chat: ['Conversa', 'Chat'], k_web: ['Internet', 'Internet'], k_other: ['Outros', 'Other'], categoria: ['Categoria', 'Category'], categorias: ['Categorias', 'Categories'],
  verMais: ['Ver mais {n}', 'Show {n} more'], menos: ['Mostrar menos', 'Show less'], sozinhoVazio: ['O Tikko já está contando. Os programas aparecem aqui depois de um minuto de uso.', 'Tikko is already counting. Programs show up here after a minute of use.'],
  contar: ['O que contar', 'What to count'], tudo: ['Programas', 'Programs'], tudoS: ['Quais o Tikko conta.', 'Which ones Tikko counts.'], linhaS: ['Guarda em que horas você usou cada programa.', 'Keeps at what times you used each program.'], soVoce: ['Só você vê. Tudo fica neste PC.', 'Only you can see it. Everything stays on this PC.'], naConta: ['Só você vê. Para voltar depois de formatar, vão trancados para a sua conta o nome, o ícone e o tempo dos programas. Os horários e os projetos ficam só neste PC.', 'Only you can see it. So it comes back after a format, the name, icon and time of the programs go locked to your account. The hours and the projects stay on this PC only.'], naContaLista: ['Só você vê. Vão trancados para a sua conta só os programas que você escolheu. Os horários e os projetos ficam só neste PC.', 'Only you can see it. Only the programs you picked go locked to your account. The hours and the projects stay on this PC only.'],
  enviar: ['Guardar todos na conta 7ZONE', 'Keep all of them in the 7ZONE account'], enviarS: ['Se formatar o PC, eles voltam com nome, ícone e tempo.', 'If you format the PC, they come back with name, icon and time.'], enviarT: ['Tirar da conta?', 'Take them out of the account?'], enviarP: ['Os programas que o Tikko achou sozinho saem da conta e dos seus outros PCs. Neste PC nada muda.', 'The programs Tikko found by itself leave the account and your other PCs. Nothing changes on this PC.'], enviarB: ['Tirar', 'Take out'],
  apagarL: ['Apagar a linha do tempo', 'Delete the timeline'], apagarB: ['Apagar', 'Delete'], apagarT: ['Apagar a linha do tempo?', 'Delete the timeline?'], apagarP: ['Some em que horas você usou cada programa e a que horas o PC ligou e desligou. O tempo total de cada dia e de cada programa continua. Não dá para desfazer.', 'The hours at which you used each program and the PC was turned on and off go away. The total of each day and each program stays. This cannot be undone.'], apagada: ['Linha do tempo apagada.', 'Timeline deleted.'],
  todos: ['Todos', 'All'], escolhidos: ['Só os que eu escolher', 'Only the ones I pick'], quais: ['Programas que contam', 'Programs that count'], escolher: ['Escolher', 'Pick'], quaisS: ['O Tikko conta', 'Tikko counts'], jaContou: ['Já contado', 'Counted so far'], prontoB: ['Pronto', 'Done'], windows: ['Windows e outros', 'Windows and others'], windowsP: ['Área de trabalho, usos rápidos e programas parados', 'Desktop, quick uses and stopped programs'], windowsS: ['Área de trabalho e usos rápidos', 'Desktop and quick uses'], mais8: ['e mais {n} em outros', 'and {n} in others'], jaLigado: ['Já estava ligado à meia-noite', 'Already on at midnight'], semDesligar: ['Não foi desligado neste dia', 'Not turned off that day'], naoConta: ['Não está contando', 'Not being counted'], voltou: ['Voltou a contar', 'Counting again'], parou: ['Parou de contar', 'Stopped counting'], outrosPCs: ['Da sua conta', 'From your account'],
  pulados: ['Programas parados', 'Stopped programs'], ver: ['Ver', 'See'], voltarC: ['Voltar a contar', 'Count again'],
  perguntaT: ['Contar todos os programas daqui em diante?', 'Count every program from now on?'], perguntaS: ['Sua lista e seus tempos continuam. Só você vê o que ele contar.', 'Your list and times stay. Only you can see what it counts.'], soLista: ['Só a minha lista', 'Only my list'], contarTudo: ['Contar tudo', 'Count everything'],
  deTudo: ['De tudo', 'Of everything'], deTrab: ['Só trabalho', 'Work only'], metaTrabS: ['Tempo em uso nos programas de trabalho.', 'Time in use in work programs.'],
  naoReg: ['Parar de contar', 'Stop counting'],
  outros: ['Outros', 'Others'], corDe: ['Cor', 'Color'], corPadrao: ['Voltar ao padrão', 'Back to default'], verdeAgua: ['Verde-água', 'Teal'], laranja: ['Laranja', 'Orange'], azul: ['Azul', 'Blue'], amarelo: ['Amarelo', 'Yellow'], rosa: ['Rosa', 'Pink'], verde: ['Verde', 'Green'], violeta: ['Violeta', 'Violet'], vermelho: ['Vermelho', 'Red'],
  meta: ['Meta por dia', 'Daily goal'], metaDia: ['Meta do dia', 'Daily goal'], metaDiaS: ['Tempo em uso somado de todos os programas.', 'Time in use of all programs added up.'], semMeta: ['Sem meta', 'No goal'], metaBatida: ['Meta batida', 'Goal reached'],
  volta: ['Avisar quando eu voltar', 'Tell me when I come back'], voltaS: ['Depois de 10 minutos ou mais fora do PC.', 'After 10 minutes or more away from the PC.'], avisos: ['Metas e avisos', 'Goals and notices'],
  mira: ['Clicar na janela', 'Click its window'], adicionado: ['Adicionado', 'Added'],
  outroPC: ['Não está neste PC', 'Not on this PC'], somaPCs: ['O tempo em uso soma o que veio da sua conta. PC ligado é só deste.', 'Time in use adds what came from your account. PC on is only about this one.'], todosPCs: ['O tempo some em todos os PCs da sua conta.', 'The time goes away on every PC of your account.'],
  render: ['Render', 'Render'], renderizando: ['Renderizando', 'Rendering'],
  programas: ['Programas', 'Programs'], ativo: ['Em uso', 'In use'], ocioso: ['Ocioso', 'Idle'], total: ['Total', 'Total'], inicio: ['Desde o início', 'All time'],
  oQueE: ['Ocioso: programa aberto na tela, sem mouse nem teclado por mais de', 'Idle: program open on screen, with no mouse or keyboard for over'], ociosoOff: ['O tempo ocioso está desligado nos Ajustes: tudo conta como em uso.', 'Idle time is off in Settings: everything counts as in use.'],
  abertos: ['Clique no que quer contar', 'Click the ones you want to count'], nenhumAberto: ['Nenhum programa novo aberto agora.', 'No new program open right now.'], procurar: ['Procurar no computador…', 'Browse this computer…'],
  cancelar: ['Cancelar', 'Cancel'], fechar: ['Fechar', 'Close'], ok: ['OK', 'Done'], nome: ['Nome', 'Name'],
  zerar: ['Zerar tempo', 'Reset time'], remover: ['Remover da lista', 'Remove from list'],
  zerarT: ['Zerar o tempo?', 'Reset the time?'], zerarP: ['Apaga todo o tempo contado deste programa. Não dá para desfazer.', 'Deletes all time counted for this program. This cannot be undone.'], zerarY: ['Zerar', 'Reset'],
  removerT: ['Remover da lista?', 'Remove from the list?'], removerP: ['O programa sai da lista e o tempo dele é apagado. Não dá para desfazer.', 'The program leaves the list and its time is deleted. This cannot be undone.'], removerY: ['Remover', 'Remove'],
  week: ['Semana', 'Week'], month: ['Mês', 'Month'], year: ['Ano', 'Year'], antes: ['Período anterior', 'Previous period'], seguinte: ['Próximo período', 'Next period'],
  nadaweek: ['Nada contado nesta semana.', 'Nothing counted this week.'], nadamonth: ['Nada contado neste mês.', 'Nothing counted this month.'], nadayear: ['Nada contado neste ano.', 'Nothing counted this year.'],
  porDia: ['Em uso por dia', 'In use per day'], porMes: ['Em uso por mês', 'In use per month'], soTotal: ['Mês antigo: ficou só o total, sem os dias.', 'Older month: only the total is kept, not the days.'], desde: ['O tempo ocioso começou a ser contado em', 'Idle time started being counted on'],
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
  aberto: ['Aberto', 'Open'], abertoHa: ['Aberto há', 'Open for'], abertoHoje: ['Aberto hoje', 'Open today'], jogoAberto: ['Jogo aberto', 'Game open'], jogoAbertoS: ['Desde que ele abriu, mesmo com outra janela na frente.', 'Since it started, even with another window in front.'],
  jogos: ['Jogos', 'Games'], jogado: ['Jogado', 'Played'], sessaoLonga: ['Sessão mais longa', 'Longest session'], sessaoMedia: ['Média por sessão', 'Average session'], maisJoga: ['Mais joga às', 'Plays most at'], semJogo: ['Nenhum jogo neste período.', 'No games in this period.'], foiEm: ['Sessão mais longa', 'Longest session'],
  sessoesDesde: ['As sessões vêm da linha do tempo, que começou em', 'Sessions come from the timeline, which began on'], semLinhaJ: ['As sessões vêm da linha do tempo, que não tem dias neste período.', 'Sessions come from the timeline, which has no days in this period.'],
  limiteJ: ['Limite por dia', 'Daily limit'], limiteJS: ['Avisa 10 minutos antes e quando chegar. O jogo não fecha.', 'Tells you 10 minutes before and when you get there. The game stays open.'], semLimite: ['Sem limite', 'No limit'], limiteN: ['Limite', 'Limit'], passouL: ['Passou do limite', 'Over the limit'], limiteDica: ['Clique num jogo para ver os detalhes e pôr um limite por dia.', 'Click a game to see its details and set a daily limit.'],
  sitesT: ['Tempo por site', 'Time per site'], sitesS: ['No Chrome e no Edge. Só o nome do site.', 'In Chrome and Edge. Only the site name.'], sitesHoje: ['Sites hoje', 'Sites today'], sitesVazio: ['Nenhum site contado hoje neste navegador.', 'No site counted today in this browser.'],
  sitesPerg: ['Ver quanto tempo você passa em cada site?', 'See how long you spend on each site?'], sitesPergS: ['No Chrome e no Edge. Guarda só o nome do site, nunca o endereço nem a janela anônima. Fica só neste PC.', 'In Chrome and Edge. Keeps only the site name, never the address or private windows. Stays on this PC only.'],
  sitesPulados: ['Sites que não contam', 'Sites not counted'], sitesApagar: ['Apagar o tempo dos sites', 'Delete the site times'], sitesApagarT: ['Apagar o tempo dos sites?', 'Delete the site times?'], sitesApagarP: ['Some o tempo de cada site. O tempo dos programas continua. Não dá para desfazer.', 'The time of each site goes away. The time of the programs stays. This cannot be undone.'], sitesApagado: ['Tempo dos sites apagado.', 'Site times deleted.'],
  sitesNaoT: ['Não contar mais este site?', 'Stop counting this site?'], sitesNaoP: ['O tempo dele some e ele não conta mais. Dá para voltar nos Ajustes.', 'Its time goes away and it is not counted anymore. You can undo this in Settings.'], sitesNaoB: ['Não contar', 'Do not count'], sitesParou: ['Não conta mais', 'Not counted anymore'],
  novaT: ['Versão nova do Tikko', 'New Tikko version'], novaS: ['disponível', 'available'], atualizar: ['Atualizar agora', 'Update now'], depois: ['Depois', 'Later'], pular: ['Pular esta versão', 'Skip this version'], baixando: ['Baixando…', 'Downloading…'], mudou: ['O que mudou', 'What changed'],
};
// Tooltips: the practical effect of each option.
const TIPS = {
  cor: ['A cor deste programa no gráfico, só do tempo em uso. Clique para trocar.', 'The color of this program in the chart, time in use only. Click to change it.'],
  corOutros: ['No gráfico, ele está somado em Outros. Clique para dar uma cor só dele.', 'In the chart, it is added to Others. Click to give it its own color.'],
  ligado: ['Vem do histórico do Windows, então conta mesmo com o Tikko fechado. PC suspenso conta como desligado.', 'From the history Windows keeps, so it counts even with Tikko closed. A sleeping PC counts as off.'],
  emUso: ['Você usando mouse, teclado ou controle, ou com um vídeo tocando na frente.', 'You using the mouse, keyboard or controller, or with a video playing in front.'],
  parado: ['PC ligado sem ninguém mexendo, ou com a tela bloqueada. Render fica à parte.', 'PC on with nobody using it, or with the screen locked. Render is kept apart.'],
  tudo: ['Conta o programa que está na frente. Clique nele na lista para mudar a categoria ou parar de contar.', 'Counts the program in front. Click it on the list to change its category or stop counting it.'],
  linhaTempo: ['Só o nome do programa e o horário. Nunca o título da janela, o site ou o que você digita. Fica guardada por cerca de um ano.', 'Only the program name and the time. Never the window title, the site or what you type. It is kept for about a year.'],
  enviar: ['Vai trancado antes de sair do PC, e nem a 7ZONE consegue abrir. Desligar apaga da conta o que já foi.', 'It is locked before it leaves the PC, and not even 7ZONE can open it. Turning it off deletes from the account what already went.'],
  categoria: ['O Tikko tenta adivinhar. Se errou, troque aqui e vale para todos os dias.', 'Tikko takes a guess. If it is wrong, change it here and it applies to every day.'],
  naoReg: ['O tempo que já foi contado fica. Dá para voltar a contar quando quiser, aqui ou nos Ajustes.', 'The time already counted stays. You can count it again whenever you want, here or in Settings.'],
  ativo: ['O programa estava na frente e você usando o mouse, o teclado ou o controle, ou vendo um vídeo nele. Programa aberto atrás de outro não conta.', 'The program was in front and you were using the mouse, keyboard or controller, or watching a video in it. A program open behind another does not count.'],
  ocioso: ['O programa continuou na frente, mas sem mouse nem teclado. Se um render estava rodando, esse tempo vai para Render.', 'The program stayed in front with no mouse or keyboard. If a render was running, that time goes to Render.'],
  render: ['Ninguém mexendo e um programa de vídeo ou 3D trabalhando pesado, como um render no After, no Premiere ou no Blender.', 'Nobody at the PC and a video or 3D program working hard, like a render in After Effects, Premiere or Blender.'],
  total: ['Em uso e ocioso somados: todo o tempo em que o programa ficou na frente.', 'In use and idle added up: all the time the program was in front.'],
  porDia: ['Média só dos dias em que algo foi contado. Dia sem uso não puxa o número para baixo.', 'Average of only the days with something counted. Days off do not pull the number down.'],
  porMes: ['Média só dos meses em que algo foi contado.', 'Average of only the months with something counted.'],
  usoPorDia: ['Média só dos dias em que algo foi contado. Dia sem uso não puxa o número para baixo.', 'Average of only the days with something counted. Days off do not pull the number down.'],
  usoPorMes: ['Média só dos meses em que algo foi contado.', 'Average of only the months with something counted.'],
  pausar: ['Para de contar tudo, em uso e ocioso, até você retomar. Continua pausado mesmo se fechar e abrir o Tikko.', 'Stops counting everything, in use and idle, until you resume. It stays paused even if you close and reopen Tikko.'],
  mostrar: ['Uma tirinha com o programa que está na tela e o tempo em uso de hoje. Clicar nela não tira você do programa em que está.', 'A small strip with the program on screen and its time in use today. Clicking it does not take you out of your program.'],
  telaCheia: ['O tempo continua sendo contado enquanto a barrinha está escondida.', 'Time keeps being counted while the bar is hidden.'],
  limite: ['Até chegar nesse tempo, ficar parado ainda conta como em uso. Em "Nunca", tudo conta como em uso.', 'Until that time is reached, being still counts as in use. With "Never", everything counts as in use.'],
  iniciar: ['Desligado, o tempo só começa a contar depois que você abre o Tikko.', 'When off, time only starts counting after you open Tikko.'],
  zerar: ['Apaga o tempo de hoje, dos dias passados e do Resumo só deste programa. Ele continua na lista.', 'Deletes the time from today, past days and the Summary for this program only. It stays on the list.'],
  autoUp: ['Espera dois minutos sem mouse nem teclado, e nunca no meio de um jogo ou vídeo em tela cheia. O tempo contado é guardado antes. Desligado, ele só avisa.', 'Waits for two minutes without mouse or keyboard, never during a full screen game or video. Counted time is saved first. When off, it only tells you.'],
  meta: ['O Tikko avisa uma vez por dia quando o tempo em uso chega nela. A contagem continua.', 'Tikko tells you once a day when time in use gets there. Counting goes on.'],
  volta: ['Diz quanto tempo você ficou fora. Só aparece se um programa da lista estava contando quando você saiu.', 'Says how long you were away. Only shows if a program on the list was counting when you left.'],
  mira: ['O Tikko se esconde, e você clica em qualquer janela aberta. O programa dela entra na lista sem receber o clique.', 'Tikko hides and you click any open window. Its program goes on the list without getting the click.'],
  sessao: ['Tempo seguido no mesmo jogo, contando o ocioso. Sair dele por até 10 minutos não quebra a sessão.', 'Time in a row in the same game, idle included. Leaving it for up to 10 minutes does not end the session.'],
  maisJoga: ['A hora do dia em que você mais jogou neste período.', 'The hour of the day in which you played the most in this period.'],
  jogoAberto: ['Conta desde que o jogo abriu, na frente ou não, como o Discord. Em uso conta só com o jogo na frente.', 'Counts since the game started, in front or not, like Discord. In use only counts with the game in front.'],
  jogado: ['Tempo com um jogo na frente, em uso e ocioso, neste período.', 'Time with a game in front, in use and idle, in this period.'],
  limiteJ: ['Um aviso discreto 10 minutos antes e outro ao chegar, uma vez por dia. O Tikko nunca fecha o jogo.', 'A quiet notice 10 minutes before and another when you get there, once a day. Tikko never closes the game.'],
  sites: ['Olha só o nome do site da aba na frente, a cada 3 segundos. Nunca o endereço, a busca, o que você digita ou a janela anônima. Firefox, Brave e Opera não entram.', 'Looks only at the site name of the tab in front, every 3 seconds. Never the address, the search, what you type or private windows. Firefox, Brave and Opera are left out.'],
  site: ['Clique para não contar mais este site.', 'Click to stop counting this site.'],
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
const colHead = () => COLS.map((k) => `<span class="n" data-tip="${k}">${T(k === 'ativo' ? ATIVO() : k)}</span>`).join('');
const GOALS = [0, 15, 30, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720], gl = (m, none = 'semMeta') => (m ? hm(m * 60).replace(/ 00min$/, '') : T(none));
const goalPick = (v, attr, label, none) => `<select ${attr} aria-label="${esc(label)}">${GOALS.map((g) => `<option value="${g}" ${v === g ? 'selected' : ''}>${gl(g, none)}</option>`).join('')}</select>`;
const goalText = (a) => [!a.goal ? '' : timeOf(a.id).active >= a.goal * 60 ? `${T('metaBatida')}: ${gl(a.goal)}` : `${T('meta')}: ${gl(a.goal)}`, limitText(a)].filter(Boolean).join(' · ');
const dayGoal = () => { const g = S.config.goal, n = S.config.goalOf === 'work' ? S.apps.reduce((t, a) => t + (a.kind === 'work' ? timeOf(a.id).active : 0), 0) : S.live.day.active; return g ? Math.min(100, Math.floor((n / (g * 60)) * 100)) : 0; };
const idleNote = () => (S.config.idleLimit ? `${T('oQueE')} ${T('o' + S.config.idleLimit)}.` : T('ociosoOff'));
const liveOf = (id) => (S.live.active !== id ? '' : S.live.why === 'idle' ? 'i' : 'a');
const ZERO = { active: 0, idle: 0, all: 0, allIdle: 0 }, timeOf = (id) => S.live.t[id] || ZERO, allOf = (id) => ({ active: timeOf(id).all, idle: timeOf(id).allIdle });
const PAGES = ['hoje', 'resumo', 'barra', 'ajustes'];

// ---------------------------------------------------------------- PC, timeline and categories
const KIND = { work: 0, game: 6, video: 1, chat: 2, web: 3, other: 'x' }, KINDS = Object.keys(KIND), kindOf = (id) => (who(id) || {}).kind || 'other';
const at = (s) => { const h = Math.floor(s / 3600) % 24, m = String(Math.floor(s / 60) % 60).padStart(2, '0'); return en() ? `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}` : `${h}:${m}`; };
const hourOf = (s) => { const h = Math.round(s / 3600) % 24; return en() ? `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}` : `${h}h`; };
const PC3 = [['ligado', 'on'], ['emUso', 'use'], ['parado', 'idle']];
const trio = (pc) => { const l = pc.render >= 60 ? [...PC3, ['render', 'render']] : PC3; return `<div class="stats three ${l.length > 3 ? 'r4' : ''}">${l.map(([k, v]) => `<div data-tip="${k}"><small>${v === 'render' ? '<i class="r"></i>' : ''}${T(k)}</small><b class="clock" data-pc="${v}">${hm(pc[v])}</b></div>`).join('')}</div>`; };
const onAt = (pc, past) => past ? [pc.first < 0 ? '' : pc.first < 60 ? T('jaLigado') : `${T('ligou')} ${at(pc.first)}`, pc.last < 0 ? '' : pc.last >= 86399 ? T('semDesligar') : `${T('desligou')} ${at(pc.last)}`].filter(Boolean).join(' · ') : (pc.born ? `${T('contaDesde')} ${at(pc.first)}` : pc.first < 0 ? '' : pc.first < 60 ? T('desdeOntem') : `${T('ligou')} ${at(pc.first)}`);
const closedNote = (pc) => (pc.closed >= 300 ? ` ${T('fechadoN')} ${hm(pc.closed)}.` : '') + (pc.far >= 60 ? ` ${T('somaPCs')}` : '');
// Name of a stretch: the program, or what the PC was doing.
const cellName = (c) => (c.kind === 'app' ? nameOf(c.id) || T('semNome') : c.kind === 'render' ? (c.id ? `${T('render')}: ${rname(c.id)}` : T('render')) : T({ idle: 'parado', pause: 'pausado', closed: 'fechado', off: 'desligado' }[c.kind]));
// Render: only shows when there is some. Name of the program that rendered, and the time next to the others.
const rname = (id) => (S.rnames || {})[id] || nameOf(id) || T('semNome');
const rPair = (pc) => (pc.render >= 60 ? `<span data-tip="render">${T('render')} <b class="clock" data-pc="render">${hm(pc.render)}</b></span>` : '');
const rCard = (list) => (list && list.length && list.reduce((t, x) => t + x.secs, 0) >= 60 ? `<div class="thead"><h2 data-tip="render">${T('render')}</h2></div><div class="card">${list.map((x) => { const a = who(x.id); return `<div class="row rend"><span class="cor"><i class="r"></i></span>${a ? ico(a) : ''}<span class="grow t one">${esc(rname(x.id))}</span><span class="n">${hm(x.secs)}</span></div>`; }).join('')}</div>` : '');
const cellBg = (c) => (c.kind === 'app' ? `background:var(--c${KIND[c.id ? kindOf(c.id) : 'other']})` : '');
const strips = {}; // what is drawn in each strip, for the mouse
function strip(s, id) {
  strips[id] = s; const w = s.to - s.from, pc = (x) => ((x / w) * 100).toFixed(3) + '%', hours = w / 3600, every = [1, 2, 3, 4, 6].find((n) => hours / n <= 9) || 6, ticks = [];
  for (let h = s.from; h <= s.to; h += 3600) if ((h / 3600) % every === 0 && (h - s.from) / w < 0.97) ticks.push(`<span style="left:${pc(h - s.from)}">${hourOf(h)}</span>`);
  return `<div class="strip" data-strip="${id}"><div class="track" role="img" aria-label="${T('linha')}">${s.cells.map((c, i) => `<i class="${c.kind}" data-cell="${i}" style="left:${pc(c.s - s.from)};width:${pc(c.e - c.s)};${cellBg(c)}"></i>`).join('')}</div><div class="ticks">${ticks.join('')}</div><div class="tip" hidden></div></div>`;
}
document.addEventListener('pointermove', (e) => {
  const c = e.target.closest?.('[data-cell]'), box = c && c.closest('.strip'); for (const t of document.querySelectorAll('.strip .tip')) if (!box || !box.contains(t)) t.hidden = true; if (!c) return;
  const x = strips[box.dataset.strip].cells[+c.dataset.cell], t = $('.tip', box); if (!x) return; t.innerHTML = `<b>${esc(cellName(x))}</b><span>${at(x.s)} ${en() ? 'to' : 'às'} ${at(x.e)}</span>`; t.hidden = false;
  const b = box.getBoundingClientRect(); t.style.left = Math.max(0, Math.min(b.width - t.offsetWidth, e.clientX - b.left - t.offsetWidth / 2)) + 'px';
});
// [{ k, active, idle }] by category, largest first.
const byKind = (list) => { const m = {}; for (const a of list) { const k = kindOf(a.id), x = (m[k] ||= { k, active: 0, idle: 0 }); x.active += a.active; x.idle += a.idle; } return Object.values(m).filter((x) => x.active + x.idle > 0).sort((a, b) => b.active + b.idle - a.active - a.idle); };
const ATIVO = () => (S.config.auto ? 'emUso' : 'ativo');
const legend = (list, pc) => { const l = byKind(list).filter((x) => x.active >= 60), off = [['parado', 'o', pc.idle], ['render', 'r', pc.render || 0], ['fechado', 'h', pc.closed]].filter((x) => x[2] >= 60); return l.length + off.length ? `<div class="legend">${l.map((x) => `<span>${dot(KIND[x.k])}${T('k_' + x.k)} <b class="clock">${hm(x.active)}</b></span>`).join('')}${off.map(([k, c, n]) => `<span><i class="${c}"></i>${T(k)} <b class="clock">${hm(n)}</b></span>`).join('')}</div>` : ''; };
const first = (n) => (n > LINES + 2 ? LINES : n); // hiding one or two lines is not worth a button
// What the PC was used for outside the programs of the list, so the list adds up to the number at the top.
const restRow = (use, idle, list, f) => { const r = { active: use - list.reduce((t, a) => t + a.active, 0), idle: Math.max(0, idle - list.reduce((t, a) => t + a.idle, 0)) }; return r.active < 60 && r.idle < 60 ? '' : `<div class="row top">${f === hms ? '' : `<span class="cor">${dot('x')}</span>`}<span class="ico">${WINICO}</span><span class="grow"><span class="t one">${T('windows')}</span><span class="s one">${T(S.skip.length ? 'windowsP' : 'windowsS')}</span></span><span class="nums">${cells(r, f)}</span>${f === hms ? `<span class="seta" style="visibility:hidden">${ICONS.seta}</span>` : ''}</div>`; };
const WINICO = '<svg viewBox="0 0 18 18" width="16" height="16" fill="currentColor"><path d="M2 2h6.5v6.5H2zM9.5 2H16v6.5H9.5zM2 9.5h6.5V16H2zM9.5 9.5H16V16H9.5z"/></svg>';
const LINES = 8, wide = { hoje: false, resumo: false, sites: false }; // long lists show the first ones
const more = (n, k) => (n > 0 ? `<button class="row more" data-act="more" data-k="${k}">${wide[k] ? T('menos') : T('verMais').replace('{n}', n)}</button>` : '');

// ---------------------------------------------------------------- summary
let per = { kind: 'week', at: '' }, R = null; // period being viewed ('' = current) and the summary sent by the app
const dateOf = (k) => { const [y, m = 1, d = 1] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const dt = (k, o) => dateOf(k).toLocaleDateString(en() ? 'en-US' : 'pt-BR', o);
const mon = (k) => dt(k, { month: 'short' }).replace('.', '');
function when(r) {
  if (r.kind === 'day') { const t = dt(r.from, { weekday: 'long', day: 'numeric', month: 'long', ...(r.from.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' }) }); return t[0].toUpperCase() + t.slice(1); }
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
let group = 'app'; // chart and list by program or by category
const drawn = () => (page === 'projetos' ? window.proj.sum : R); // the period behind the chart on the screen
function parts(b) {
  const R = drawn(); if (group === 'kind' && page !== 'projetos') { const m = {}; for (const [id, v] of Object.entries(b.by)) { const k = kindOf(id); m[k] = (m[k] || 0) + v; } return KINDS.filter((k) => m[k]).map((k) => ({ h: KIND[k], name: T('k_' + k), v: m[k] })); }
  const own = R.apps.filter((a) => !a.other && b.by[a.id]).sort((x, y) => x.color - y.color).map((a) => ({ h: a.color, name: a.name || nameOf(a.id), v: b.by[a.id] }));
  const rest = R.apps.filter((a) => a.other).reduce((s, a) => s + (b.by[a.id] || 0), 0);
  return rest ? [...own, { h: 'x', name: T('outros'), v: rest }] : own;
}
function stack(b, high) {
  const all = [...parts(b).map((p) => ({ v: p.v, c: `var(--c${p.h})` })), ...(b.idle ? [{ v: b.idle, c: 'var(--idle)' }] : []), ...(b.render ? [{ v: b.render, c: 'var(--render)' }] : [])], sum = tot(b), room = Math.max(all.length, high - 2 * (all.length - 1));
  return all.reverse().map((p) => `<i style="height:${Math.max(1, Math.round((p.v / sum) * room))}px;background:${p.c}"></i>`).join('');
}
const tot = (b) => b.active + b.idle + (b.render || 0); // the whole bar: render goes on top
function chart(r) {
  const max = Math.max(1, ...r.bars.map(tot)), month = r.kind === 'month', H = 118;
  // Month bars are too thin for a number each: uses two scale lines instead.
  const top = month ? [1200, 3600, 7200, 14400, 21600, 28800, 43200, 57600, 86400].find((x) => x >= max) || max : max;
  const px = (s) => (s ? Math.max(2, Math.round((s / top) * H)) : 0);
  const foot = (b, i) => (r.kind === 'week' ? dt(b.date, { weekday: 'short' }).replace('.', '') : month ? (i === 0 || (i + 1) % 5 === 0 ? i + 1 : '') : mon(b.date));
  const cap = (b) => (month || b.future ? '' : tot(b) ? (r.kind === 'year' ? brief : hm)(tot(b)) : '–');
  const name = (b) => dt(b.date, r.kind === 'year' ? { month: 'long', year: 'numeric' } : { weekday: 'long', day: 'numeric', month: 'long' });
  return `<div class="chart ${r.kind}">${month ? `<div class="lines"><span>${hm(top).replace(' 00min', '')}</span><span>${hm(top / 2).replace(' 00min', '')}</span></div>` : ''}<div class="cols">${r.bars.map((b, i) => `<div class="col ${b.now ? 'now' : ''}" ${b.future ? '' : `data-bar="${i}" data-act="barGo" role="button" aria-label="${esc(`${name(b)}. ${parts(b).map((p) => `${p.name} ${hm(p.v)}, `).join('')}${T(ATIVO())} ${hm(b.active)}, ${T('ocioso')} ${hm(b.idle)}, ${b.render ? `${T('render')} ${hm(b.render)}, ` : ''}${T('total')} ${hm(tot(b))}`)}" data-name="${esc(name(b))}"`}><div class="bar"><b>${cap(b)}</b>${tot(b) ? stack(b, px(tot(b))) : ''}</div><small>${foot(b, i)}</small></div>`).join('')}</div><div class="tip" hidden></div></div>`;
}
async function loadSum() {
  const q = per, r = await call('summary', q), g = group === 'game' && r.kind !== 'day' ? await call('games', { kind: r.kind, at: r.from }) : null;
  if (r.kind === 'day' && S && S.sites && (S.sites.on || S.sites.any)) r.sites = await call('sites', { op: 'day', day: r.from });
  if (q !== per) return false;
  const same = JSON.stringify([r, g]) === JSON.stringify([R, G]); R = r; G = g;
  if (r.now && per.at) per = { kind: per.kind, at: '' };
  return !same;
}
const drawSum = async () => { if (await loadSum() && page === 'resumo') render(); };
// Hovering a bar shows its numbers.
document.addEventListener('pointerover', (e) => {
  const t = $('.chart .tip'), R = drawn(); if (!t || !R) return;
  const c = e.target.closest('.col[data-bar]'); t.hidden = !c; if (!c) return;
  const b = (group === 'game' && G ? G.bars : R.bars)[+c.dataset.bar];
  t.innerHTML = `<b>${esc(c.dataset.name)}</b>${parts(b).sort((x, y) => (x.h === 'x') - (y.h === 'x') || y.v - x.v).map((p) => `<span>${dot(p.h)}<u class="one">${esc(p.name)}</u></span><em>${hm(p.v)}</em>`).join('')}<span>${T(ATIVO())}</span><em>${hm(b.active)}</em><span><i class="o"></i>${T('ocioso')}</span><em>${hm(b.idle)}</em>${b.render ? `<span><i class="r"></i>${T('render')}</span><em>${hm(b.render)}</em>` : ''}<span>${T('total')}</span><em>${hm(tot(b))}</em>`;
  const box = t.parentElement.getBoundingClientRect(), r = c.getBoundingClientRect(), w = t.offsetWidth, x = r.left - box.left;
  t.style.left = (x + r.width + 6 + w <= box.width ? x + r.width + 6 : x - w - 6) + 'px';
});

// ---------------------------------------------------------------- games
// "Games" in the Summary list: shows up once a game was counted. Same chart and colors, only the games, with sessions and covers.
let G = null; // the games of the period on screen
const hasGames = () => [...S.apps, ...S.far].some((a) => a.kind === 'game' && timeOf(a.id).all + timeOf(a.id).allIdle >= 60);
// Time with the game open, in front or not. While it is open: since it started, the same number Discord shows.
const openText = (a) => { const t = timeOf(a.id); return a.kind !== 'game' ? '' : t.born ? `${T('abertoHa')} ${hms(Math.max(0, Math.floor((Date.now() - t.born) / 1000)))}` : t.open >= 60 ? `${T('abertoHoje')}: ${hm(t.open)}` : ''; };
const openTag = (a) => (a.kind === 'game' ? `<span class="aberto" data-open="${esc(a.id)}" data-tip="jogoAberto">${openDot(a)}</span>` : '');
const openDot = (a) => { const t = openText(a); return t && ' · ' + t; };
const limitText = (a) => (!a.limit ? '' : `${timeOf(a.id).active >= a.limit * 60 ? T('passouL') : T('limiteN')}: ${gl(a.limit)}`);
const openRow = (id) => { const t = timeOf(id); return `${T('hoje')} ${hm(t.open)} · ${T('total')} ${hm(t.openAll)}`; };
const limitRow = (a) => `<div class="row"><span class="grow" data-tip="limiteJ"><span class="t">${T('limiteJ')}</span><span class="s">${T('limiteJS')}</span></span>${goalPick(a.limit || 0, `data-limitof="${esc(a.id)}"`, T('limiteJ'), 'semLimite')}</div>`;
const capa = (a, url) => `<span class="capa">${url ? `<img src="${esc(url)}" alt="">` : a.icon ? `<img class="i" src="${esc(a.icon)}" alt="">` : esc((a.name || '?')[0].toUpperCase())}</span>`;
function gamesPage(top, swap) {
  const g = G, s = (k, v, tip = k) => `<div data-tip="${tip}"><small>${T(k)}</small><b class="clock">${v}</b></div>`, l = g.longest, la = l && who(l.id);
  const row = (x) => { const a = who(x.id), r = R.apps.find((y) => y.id === x.id) || { other: true }, mine = S.apps.includes(a), tag = mine ? 'button' : 'div'; return !a ? '' : `<${tag} class="row top" ${mine ? `data-act="app" data-id="${esc(a.id)}"` : ''}><span class="cor">${dot(hue(r))}</span>${capa(a, x.cover)}<span class="grow"><span class="t one">${esc(a.name)}</span><span class="s one">${mine ? '' : T('outroPC') + ' · '}${R.open[x.id] ? `<b class="aberto" data-tip="jogoAberto">${T('jogoAberto')}: ${hm(R.open[x.id])}</b> · ` : ''}${a.limit ? limitText(a) + ' · ' : ''}${T('inicio')}: ${hm(x.all)}</span></span><span class="nums">${cells(x, hm)}</span><span class="seta" ${mine ? '' : 'style="visibility:hidden"'}>${ICONS.seta}</span></${tag}>`; };
  const note = [l && la ? `${T('foiEm')}: ${esc(la.name)}, ${dt(l.day, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')}, ${en() ? 'from' : 'das'} ${at(l.from)} ${en() ? 'to' : 'às'} ${at(l.to)}.` : '', g.noLine ? T('semLinhaJ') : g.since ? `${T('sessoesDesde')} ${dt(g.since, { day: 'numeric', month: 'long' })}.` : ''].filter(Boolean).join(' ');
  if (!g.apps.length) return `${top}<div class="card none">${T('semJogo')}</div><div class="thead">${swap}</div>`;
  return `${top}<div class="card"><div class="stats jogos">${s('jogado', hm(g.active + g.idle))}${s('sessaoLonga', l ? hm(l.secs) : '–', 'sessao')}${Object.keys(R.open).length ? s('jogoAberto', hm(Object.values(R.open).reduce((n, x) => n + x, 0))) : s('sessaoMedia', g.count ? hm(g.avg) : '–', 'sessao')}${s('maisJoga', g.hour < 0 ? '–' : hourOf(g.hour * 3600))}</div>${chart({ kind: R.kind, bars: g.bars })}</div>
    ${note ? `<p class="note">${note}</p>` : ''}<div class="thead arrow">${swap}${colHead()}</div><div class="card">${g.apps.map(row).join('')}</div><p class="note">${T('limiteDica')}</p>`;
}

function status(l) {
  if (l.paused) return { on: false, text: T('pausado') };
  if (l.why === 'render') return { on: true, text: `${T('renderizando')}: ${l.render}` };
  if (l.active) { const a = S.apps.find((x) => x.id === l.active); return { on: l.why !== 'idle', text: `${T(l.why === 'idle' ? 'ocioso' : 'contando')}: ${a ? a.name : ''}` }; }
  return { on: false, text: T(S.config.auto ? 'foraTudo' : 'fora') };
}
const farRows = () => `${S.far.filter((a) => timeOf(a.id).active + timeOf(a.id).idle).map((a) => `<div class="row top">${ico(a)}<span class="grow"><span class="t one">${esc(a.name)}</span><span class="s">${T('outroPC')}</span></span><span class="nums" data-t="${esc(a.id)}">${cells(timeOf(a.id), hms)}</span><span class="seta" style="visibility:hidden">${ICONS.seta}</span></div>`).join('')}`;
const goalBar = () => (S.config.goal ? `<div class="goal" data-tip="meta"><div class="gbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${dayGoal()}" aria-label="${T('metaDia')}"><i id="goalB" style="width:${dayGoal()}%"></i></div><small id="goalN">${dayGoal() >= 100 ? T('metaBatida') : T('metaDia')}: ${gl(S.config.goal)}</small>${streakLine()}</div>` : '');
const askStart = () => (S.packaged && !S.config.autoStart && !S.config.askedStart ? `<div class="card" id="askStart"><div class="row"><span class="grow"><span class="t">${T('comecar')}</span><span class="s">${T('comecarS')}</span></span><button class="btn" data-act="startNo">${T('agoraNao')}</button><button class="btn main" data-act="startYes">${T('ligar')}</button></div></div>` : '');
const projAsk = () => (window.proj ? window.proj.offer() : '');
// Sites (Chrome and Edge): asked once, shown in the browser sheet and in the day of the Summary.
const browser = (a) => /\\(chrome|msedge)\.exe$/i.test((a && a.path) || '');
const askSites = () => { const x = S.sites; return !x || x.on || x.asked || S.apps.filter(browser).reduce((t, a) => t + timeOf(a.id).active, 0) < 300 ? '' : `<div class="card" id="askSites"><div class="row"><span class="grow"><span class="t">${T('sitesPerg')}</span><span class="s">${T('sitesPergS')}</span></span><button class="btn" data-act="sitesLater">${T('agoraNao')}</button><button class="btn main" data-act="sitesYes">${T('ligar')}</button></div></div>`; };
const siteSheet = (a) => { const l = S.sites.today[a.id] || []; return S.sites.on ? `<h4 style="margin-top:14px">${T('sitesHoje')}</h4>${l.length ? `<div class="card pick">${siteRows(l, hms)}</div>` : `<p class="s">${T('sitesVazio')}</p>`}` : `<div class="card" style="margin-top:10px"><div class="row"><span class="grow" data-tip="sites"><span class="t">${T('sitesT')}</span><span class="s">${T('sitesS')}</span></span>${sw(false, 'sitesSet', '', T('sitesT'))}</div></div>`; };
const siteRows = (l, f) => l.map((x) => `<button class="row" data-act="siteSkip" data-site="${esc(x.site)}" data-tip="site"><span class="ico">${esc(x.site[0].toUpperCase())}</span><span class="grow t one">${esc(x.site)}</span><span class="n">${f(x.secs)}</span></button>`).join('');
const pages = {
  hoje() {
    const auto = S.config.auto, mine = S.apps.filter((a) => auto || !a.auto), pc = S.live.pc;
    if (!mine.length && !auto) return `<div class="empty"><img src="${LOGO}" alt=""><div><b>${T('vazioT')}</b><p>${T('vazioP')}</p></div><button class="btn main" data-act="addOpen">${T('adicionar')}</button></div>`;
    const st = status(S.live), d = S.live.day;
    const sum = (a) => timeOf(a.id).active + timeOf(a.id).idle, used = auto ? mine.filter((a) => sum(a) >= 60 || S.live.active === a.id || a.goal || a.limit).sort((a, b) => sum(b) - sum(a)) : mine, rows = !auto || wide.hoje ? used : used.slice(0, first(used.length));
    const row = (a) => `<button class="row top" data-act="app" data-id="${esc(a.id)}">${ico(a)}<span class="grow"><span class="t one">${esc(a.name)}</span><span class="s one">${a.off ? T('naoConta') : dot(KIND[a.kind]) + T('k_' + a.kind)}${openTag(a)}${a.goal || a.limit ? ` · <span data-goal="${esc(a.id)}">${goalText(a)}</span>` : ''}</span></span><span class="nums" data-t="${esc(a.id)}">${cells(timeOf(a.id), hms, liveOf(a.id))}</span><span class="seta">${ICONS.seta}</span></button>`;
    const line = pc.on < 60 && !S.strip.cells.length ? '' : `<div class="thead"><h2>${T('linha')}</h2><button class="link" data-act="seeDay">${T('verDia')}</button></div><div class="card day">${auto ? '' : trio(pc)}${S.strip.cells.length ? strip(S.strip, 'hoje') : ''}${legend([...mine, ...S.far].map((a) => ({ id: a.id, ...timeOf(a.id) })), pc)}</div>`;
    const focus = window.focoCard ? window.focoCard() : '';
    if (auto) return `${focus}<div class="hero"><small data-tip="emUso">${T('emUsoHoje')}</small><span class="clock" data-pc="all" data-f="hms">${hms(pc.all)}</span><p><span class="dot ${st.on ? 'on' : ''}" id="dot"></span><span id="status" class="one">${esc(st.text)}</span></p>
        <div class="pair"><span data-tip="ligado">${T('ligado')} <b class="clock" data-pc="on">${hm(pc.on)}</b></span><span data-tip="parado">${T('parado')} <b class="clock" data-pc="idle">${hm(pc.idle)}</b></span>${rPair(pc)}<span>${pc.far >= 60 ? `${T('outrosPCs')} <b class="clock" data-pc="far">${hm(pc.far)}</b>` : onAt(pc)}</span></div>${goalBar()}</div>
      ${askStart() || projAsk() || askSites() || retroAsk()}${line}<div class="thead arrow"><h2>${T('programas')}</h2>${colHead()}</div>${used.length || farRows() ? `<div class="card">${rows.map(row).join('')}${farRows()}${restRow(pc.all, pc.idle, [...used, ...S.far].map((a) => timeOf(a.id)), hms)}${more(used.length - first(used.length), 'hoje')}</div>` : `<div class="card none">${T('sozinhoVazio')}</div>`}<p class="note">${idleNote()}${closedNote(pc)}</p>`;
    return `${focus}<div class="hero"><small data-tip="ativo">${T('ativo')}</small><span class="clock" id="total">${hms(d.active)}</span><p><span class="dot ${st.on ? 'on' : ''}" id="dot"></span><span id="status" class="one">${esc(st.text)}</span></p>
        <div class="pair"><span data-tip="ocioso">${T('ocioso')} <b class="clock" id="dayIdle">${hms(d.idle)}</b></span><span data-tip="total">${T('total')} <b class="clock" id="dayAll">${hms(d.active + d.idle)}</b></span>${rPair(pc)}</div>${goalBar()}</div>
      ${auto === null ? `<div class="card" id="askAuto"><div class="row"><span class="grow"><span class="t">${T('perguntaT')}</span><span class="s">${T('perguntaS')}</span></span><button class="btn" data-act="autoNo">${T('soLista')}</button><button class="btn main" data-act="autoYes">${T('contarTudo')}</button></div></div>` : askStart() || projAsk() || askSites() || retroAsk()}${line}<div class="thead arrow"><h2>${T('programas')}</h2>${colHead()}</div><div class="card">${rows.map(row).join('')}${farRows()}</div>
      <p class="note">${idleNote()}${closedNote(pc)}</p>`;
  },
  resumo() {
    if (!R) return ''; if (R.kind !== 'year') retro = ''; else if (retro === R.from.slice(0, 4) && R.retro) return retroPage();
    const nav = (k, at, d) => `<button class="wb nav" data-act="sumGo" data-k="${k}" data-at="${at}" ${at ? '' : 'disabled'} aria-label="${T(k)}">${I(d)}</button>`;
    const top = `<div class="sumbar"><div class="seg" role="group" aria-label="${T('resumo')}">${['day', 'week', 'month', 'year'].map((k) => `<button data-act="sumKind" data-k="${k}" class="${R.kind === k ? 'on' : ''}" aria-pressed="${R.kind === k}">${T(k)}</button>`).join('')}</div><span class="sp"></span>${nav('antes', R.prev, '<path d="m11 4-5 5 5 5"/>')}<b id="when" aria-live="polite">${esc(when(R))}</b>${nav('seguinte', R.next, '<path d="m7 4 5 5-5 5"/>')}</div>`;
    const day = R.kind === 'day', pc = R.pc; if (!R.apps.length && !(day && pc.on)) return `${top}<div class="card none">${T('nada' + R.kind)}</div>`;
    const line = (r) => { const a = who(r.id); return !a ? '' : `<div class="row top">${day ? `<span class="cor">${dot(KIND[a.kind])}</span>` : `<button class="cor" data-act="color" data-id="${esc(a.id)}" data-tip="${r.other ? 'corOutros' : 'cor'}" aria-label="${esc(`${T('corDe')}: ${a.name}`)}">${dot(hue(r))}</button>`}${ico(a)}<span class="grow"><span class="t one">${esc(a.name)}</span>${S.far.includes(a) ? `<span class="s">${T('outroPC')}</span>` : R.open[r.id] ? `<span class="s one" data-tip="jogoAberto">${T('jogoAberto')}: <b class="aberto">${hm(R.open[r.id])}</b></span>` : ''}</span><span class="nums">${cells(r, hm)}</span></div>`; };
    const swap = day ? `<h2>${T('programas')}</h2>` : `<h2><div class="seg small" role="group" aria-label="${T('programas')}">${[['app', 'programas'], ['kind', 'categorias'], ...(hasGames() ? [['game', 'jogos']] : [])].map(([k, t]) => `<button data-act="group" data-k="${k}" class="${group === k ? 'on' : ''}" aria-pressed="${group === k}">${T(t)}</button>`).join('')}</div></h2>`;
    const list = !R.apps.length ? '' : `<div class="thead">${swap}${colHead()}</div><div class="card">${group === 'kind' && !day ? byKind(R.apps).map((x) => `<div class="row"><span class="cor">${dot(KIND[x.k])}</span><span class="grow t">${T('k_' + x.k)}</span><span class="nums">${cells(x, hm)}</span></div>`).join('') : (wide.resumo ? R.apps : R.apps.slice(0, first(R.apps.length))).map(line).join('') + (S.config.auto && pc ? restRow(pc.use, pc.idle, R.apps, hm) : '') + more(R.apps.length - first(R.apps.length), 'resumo')}</div>`;
    if (day) {
      const rows = R.blocks.map((b) => { const a = (b.kind === 'app' || b.kind === 'render') && b.id ? who(b.id) : null; return `<div class="row blk ${b.kind}"><span class="when clock">${at(b.s)}<br>${at(b.e)}</span><i style="${cellBg(b)}"></i>${a ? ico(a) : ''}<span class="grow"><span class="t one">${esc(cellName(b))}</span>${b.other >= 60 ? `<span class="s one">${T('mais8').replace('{n}', hm(b.other))}</span>` : ''}</span><span class="n">${hm(b.secs)}</span></div>`; }).join('');
      const io = onAt(pc, !R.now);
      const st = R.sites || [], sites = st.length ? `<div class="thead"><h2>${T('sitesDia')}</h2></div><div class="card">${siteRows(wide.sites ? st : st.slice(0, first(st.length)), hm)}${more(st.length - first(st.length), 'sites')}</div>` : '';
      return `${top}<div class="card day">${trio(pc)}${io ? `<p class="io">${io}</p>` : ''}${R.strip.cells.length ? strip(R.strip, 'dia') : ''}${legend(R.apps, pc)}</div>${rows ? `<h2>${T('linha')}</h2><div class="card">${rows}</div>` : ''}${rCard(R.renders)}${list}${sites}`;
    }
    if (group === 'game' && G && hasGames()) return gamesPage(top, swap);
    const stat = (k, v, c = '') => `<div data-tip="${k}"><small>${c ? `<i class="${c}"></i>` : ''}${T(k)}</small><b class="clock">${hm(v)}</b></div>`;
    // Everything is counted: the PC and the programs tell the same story, so one row of numbers is enough.
    const one = S.config.auto && pc && pc.on, avg = R.noDays ? '' : stat(one ? (R.kind === 'year' ? 'usoPorMes' : 'usoPorDia') : R.kind === 'year' ? 'porMes' : 'porDia', R.avg);
    return `${top}${retroCard()}<div class="card"><div class="stats">${one ? stat('ligado', pc.on) + stat('emUso', pc.use) + stat('parado', pc.idle, 'o') : stat('ativo', R.active) + stat('ocioso', R.idle, 'o') + stat('total', R.active + R.idle)}${avg}</div>${vsRow()}${R.noDays ? `<p class="note solo">${T('soTotal')}</p>` : chart(R)}</div>
      ${pc && pc.on && !one ? `<div class="card" style="margin-top:12px">${trio(pc)}</div>` : ''}<p class="note">${idleNote()}${pc ? closedNote(pc) : ''}${R.idleFrom ? ` ${T('desde')} ${dt(R.idleFrom, { day: 'numeric', month: 'numeric', year: 'numeric' })}.` : ''}</p>
      ${rCard(R.renders)}${list}`;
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
    return `<h2>${T('contar')}</h2><div class="card">
        <div class="row"><span class="grow" data-tip="tudo"><span class="t">${T('tudo')}</span><span class="s">${T('tudoS')}</span></span><div class="seg small" role="group" aria-label="${T('tudo')}">${[[true, 'todos'], [false, 'escolhidos']].map(([v, t]) => `<button data-act="mode" data-k="${v}" class="${(c.auto === true) === v ? 'on' : ''}" aria-pressed="${(c.auto === true) === v}">${T(t)}</button>`).join('')}</div></div>
        ${c.auto === true ? '' : `<div class="row"><span class="grow one">${T('quais')}: ${esc(S.apps.filter((a) => !a.auto).map((a) => a.name).join(', ')) || T('nenhum').toLowerCase()}</span><button class="btn" data-act="addOpen">${T('escolher')}</button></div>`}
        <div class="row"><span class="grow" data-tip="linhaTempo"><span class="t">${T('linha')}</span><span class="s">${T('linhaS')}</span></span>${sw(c.line, 'set', 'data-key="line"', T('linha'))}</div>
        ${S.hasLine ? `<div class="row"><span class="grow">${T('apagarL')}</span><button class="btn red" data-act="wipeLine">${T('apagarB')}</button></div>` : ''}${window.proj ? window.proj.settings() : ''}
        <div class="row"><span class="grow" data-tip="sites"><span class="t">${T('sitesT')}</span><span class="s">${T('sitesS')}</span></span>${sw(S.sites.on, 'sitesSet', '', T('sitesT'))}</div>
        ${S.sites.skip.length ? `<div class="row"><span class="grow">${T('sitesPulados')}</span><button class="btn" data-act="sitesSkipOpen">${T('ver')} (${S.sites.skip.length})</button></div>` : ''}
        ${S.sites.any ? `<div class="row"><span class="grow">${T('sitesApagar')}</span><button class="btn red" data-act="sitesWipe">${T('apagarB')}</button></div>` : ''}
        ${S.skip.length ? `<div class="row"><span class="grow">${T('pulados')}</span><button class="btn" data-act="skipOpen">${T('ver')} (${S.skip.length})</button></div>` : ''}
        ${S.signed && c.auto ? `<div class="row"><span class="grow" data-tip="enviar"><span class="t">${T('enviar')}</span><span class="s">${T('enviarS')}</span></span>${sw(c.sendFound, 'sendFound', '', T('enviar'))}</div>` : ''}</div><p class="note">${T(!S.signed ? 'soVoce' : c.sendFound && c.auto ? 'naConta' : 'naContaLista')}</p>
      <h2>${T('geral')}</h2><div class="card">
        <div class="row"><span class="grow" data-tip="limite"><span class="t">${T('limite')}</span><span class="s">${T('limiteS')}</span></span><select data-change="idleLimit" aria-label="${T('limite')}">${[15, 60, 300, 0].map((v) => `<option value="${v}" ${c.idleLimit === v ? 'selected' : ''}>${T('o' + v)}</option>`).join('')}</select></div>
        <div class="row"><span class="grow" data-tip="iniciar"><span class="t">${T('iniciar')}</span><span class="s">${S.packaged ? T('iniciarS') : T('iniciarDev')}</span></span>${sw(c.autoStart, 'set', 'data-key="autoStart"', T('iniciar'), !S.packaged)}</div>
        <div class="row"><span class="grow" data-tip="autoUp"><span class="t">${T('autoUp')}</span><span class="s">${T('autoUpS')}</span></span>${sw(S.config.autoUpdate, 'set', 'data-key="autoUpdate"', T('autoUp'))}</div>
        <div class="row"><span class="grow">${T('idioma')}</span><select data-change="lang" aria-label="${T('idioma')}"><option value="pt" ${c.lang === 'pt' ? 'selected' : ''}>Português</option><option value="en" ${c.lang === 'en' ? 'selected' : ''}>English</option></select></div></div>
      <h2>${T('avisos')}</h2><div class="card">
        <div class="row"><span class="grow" data-tip="meta"><span class="t">${T('metaDia')}</span><span class="s">${T(c.goalOf === 'work' ? 'metaTrabS' : 'metaDiaS')}</span></span>${c.goal ? `<select data-change="goalOf" aria-label="${T('metaDia')}">${[['all', 'deTudo'], ['work', 'deTrab']].map(([v, t]) => `<option value="${v}" ${c.goalOf === v ? 'selected' : ''}>${T(t)}</option>`).join('')}</select>` : ''}${goalPick(c.goal, 'data-change="goal"', T('metaDia'))}</div>
        <div class="row"><span class="grow" data-tip="volta"><span class="t">${T('volta')}</span><span class="s">${T('voltaS')}</span></span>${sw(c.backNote, 'set', 'data-key="backNote"', T('volta'))}</div>${window.focoAjustes ? window.focoAjustes() : ''}</div>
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
      <h4>${T('abertos')}</h4>${l == null ? '' : l.length ? `<div class="card pick">${l.map((a, i) => `<button class="row" data-act="addPick" data-i="${i}">${ico(a)}<span class="grow"><span class="t one">${esc(a.name)}</span><span class="s one">${a.secs ? `${T('jaContou')}: ${hm(a.secs)}` : esc(a.path)}</span></span></button>`).join('')}</div>` : `<p>${T('nenhumAberto')}</p>`}
      <div class="foot"><button class="btn" data-act="addPoint" data-tip="mira">${T('mira')}</button><button class="btn left" data-act="addBrowse">${T('procurar')}</button><button class="btn ${sheet.did ? 'main' : ''}" data-act="close">${T(sheet.did ? 'prontoB' : 'cancelar')}</button></div>`;
  },
  app() {
    const a = S.apps.find((x) => x.id === sheet.id);
    if (!a) return '';
    return `<div class="head">${ico(a)}<h3 id="sheet-title" class="one grow">${esc(a.name)}</h3></div>
      <div class="card tbl"><span></span>${colHead()}<i></i><span>${T('hoje')}</span><span class="nums" data-t="${esc(a.id)}">${cells(timeOf(a.id), hms)}</span><i></i><span>${T('inicio')}</span><span class="nums" data-all="${esc(a.id)}">${cells(allOf(a.id), hm)}</span></div>${a.kind === 'game' && timeOf(a.id).openAll >= 60 ? `<div class="card" style="margin-top:10px"><div class="row"><span class="grow" data-tip="jogoAberto"><span class="t">${T('jogoAberto')}</span><span class="s">${T('jogoAbertoS')}</span></span><b class="aberto clock" data-opens="${esc(a.id)}">${openRow(a.id)}</b></div></div>` : ''}<p class="note">${idleNote()}</p>
      <div class="card" style="margin-top:10px"><div class="row"><span class="grow" data-tip="categoria">${T('categoria')}</span><select data-kindof="${esc(a.id)}" aria-label="${T('categoria')}">${KINDS.map((k) => `<option value="${k}" ${a.kind === k ? 'selected' : ''}>${T('k_' + k)}</option>`).join('')}</select></div>${a.kind !== 'game' || a.goal ? `<div class="row"><span class="grow" data-tip="meta">${T('meta')}</span>${goalPick(a.goal, `data-goalof="${esc(a.id)}"`, T('meta'))}</div>` : ''}${a.kind === 'game' || a.limit ? limitRow(a) : ''}</div>
      ${browser(a) ? siteSheet(a) : ''}
      <label class="f"><span>${T('nome')}</span><input type="text" id="rename" value="${esc(a.name)}" maxlength="60"></label>
      <p class="s" style="margin:8px 2px 0">${esc(a.path)}</p>
      <div class="foot"><button class="btn red left" data-act="reset" data-tip="zerar" data-id="${esc(a.id)}">${T('zerar')}</button>${a.off ? `<button class="btn" data-act="unskip" data-id="${esc(a.id)}">${T('voltarC')}</button>` : S.config.auto ? `<button class="btn" data-act="stop" data-tip="naoReg" data-id="${esc(a.id)}">${T('naoReg')}</button>` : `<button class="btn red" data-act="remove" data-id="${esc(a.id)}">${T('remover')}</button>`}<button class="btn main" data-act="saveName" data-id="${esc(a.id)}">${T('ok')}</button></div>`;
  },
  skip() {
    return !S.skip.length ? '' : `<div class="head"><h3 id="sheet-title" class="grow">${T('pulados')}</h3></div><div class="card pick">${S.skip.map((x) => `<div class="row"><span class="grow"><span class="t one">${esc(x.name)}</span></span><button class="btn" data-act="unskip" data-id="${esc(x.id)}">${T('voltarC')}</button></div>`).join('')}</div>
      <div class="foot"><button class="btn main" data-act="close">${T('ok')}</button></div>`;
  },
  sitesSkip() {
    return !S.sites.skip.length ? '' : `<div class="head"><h3 id="sheet-title" class="grow">${T('sitesPulados')}</h3></div><div class="card pick">${S.sites.skip.map((x) => `<div class="row"><span class="grow"><span class="t one">${esc(x)}</span></span><button class="btn" data-act="siteUnskip" data-site="${esc(x)}">${T('voltarC')}</button></div>`).join('')}</div>
      <div class="foot"><button class="btn main" data-act="close">${T('ok')}</button></div>`;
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

// Bottom of the sidebar: time in use today, for the current program or all of them.
const npText = () => (S.live.why === 'render' ? `${T('render')} ${hms(S.live.pc.render || 0)}` : (S.live.why === 'idle' ? T('ocioso') + ' ' : '') + hms(S.live.active ? timeOf(S.live.active)[S.live.why === 'idle' ? 'idle' : 'active'] : S.config.auto ? S.live.pc.all : S.live.day.active));
let shown = ''; // tab currently drawn
function render() {
  if (!S) return;
  const had = focused(); if (window.proj) window.proj.tabs();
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
  patch($('#np'), `${act ? ico(act) : `<span class="ico">${S.live.paused ? ICONS.pausa : ICONS.hoje}</span>`}<div><b class="one">${esc(act ? act.name : S.live.paused ? T('pausado') : S.live.why === 'render' ? `${T('renderizando')}: ${S.live.render}` : S.config.auto ? T('foraTudo') : T('nadaConta'))}</b><small class="one" id="npT">${npText()}</small></div>`);
  const tools = page === 'projetos' ? window.proj.tools() : page === 'hoje' && (S.config.auto || S.apps.some((a) => !a.auto)) ? `${window.focoBtn ? window.focoBtn() : ''}<button class="btn" data-act="pause" data-tip="pausar">${S.live.paused ? T('retomar') : T('pausar')}</button>${S.config.auto ? '' : `<button class="btn main" data-act="addOpen">${T('adicionar')}</button>`}<span class="gapw"></span>` : '';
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
const FKEYS = ['act', 'key', 'page', 'id', 'i', 'k', 'c', 'change', 'range', 'kindof'];
function focused() { const e = document.activeElement; if (!e || !e.dataset || !(e.dataset.act || e.dataset.change || e.dataset.range || e.dataset.kindof)) return null; return { box: e.closest('dialog, #side, #main'), sel: FKEYS.filter((k) => e.dataset[k] !== undefined).map((k) => `[data-${k}="${CSS.escape(e.dataset[k])}"]`).join('') }; }
function refocus(h) { if (!h || !h.box || !h.box.isConnected || (document.activeElement && document.activeElement !== document.body)) return; const e = h.box.querySelector(h.sel); if (e) e.focus({ preventScroll: true }); }
function drawSheet(focus) {
  const d = $('#sheet'), html = sheets[sheet.kind]();
  d.className = sheet.kind === 'up' ? 'up' : '';
  if (!html) return closeSheet();
  const typing = document.activeElement && document.activeElement.id === 'rename' ? document.activeElement.value : null;
  if (focus || !d.open) $('#sheet-body').innerHTML = html; else patch($('#sheet-body'), html);
  if (typing != null && $('#rename')) { $('#rename').value = typing; $('#rename').focus(); }
  if (!d.open) d.showModal();
  if (focus) ((sheet.kind !== 'app' && $('#sheet input')) || $('#sheet .btn.main') || $('#sheet button')).focus();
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
  more(d) { wide[d.k] = !wide[d.k]; render(); },
  // A bar opens what is inside it: the day, or the month in the year view.
  async barGo(d, el) { const b = R.bars[+el.dataset.bar]; per = { kind: R.kind === 'year' ? 'month' : 'day', at: b.date.length === 7 ? b.date + '-01' : b.date }; await drawSum(); },
  async group(d) { group = d.k; if (group === 'game') await loadSum(); render(); },
  async seeDay() { per = { kind: 'day', at: '' }; await loadSum(); acts.go({ page: 'resumo' }); },
  autoYes: () => call('set', { key: 'auto', value: true }),
  autoNo: () => call('set', { key: 'auto', value: false }),
  async mode(d) { await call('set', { key: 'auto', value: d.k === 'true' }); if (d.k === 'false' && !S.apps.some((a) => !a.auto)) await acts.addOpen(); },
  async stop(d) { const a = who(d.id); await call('stop', { id: d.id }); toast(`${T('parou')}: ${a.name}`); },
  async wipeLine() { if (await ask(T('apagarT'), T('apagarP'), T('apagarB'))) { await call('wipeLine'); toast(T('apagada')); } },
  async sendFound() { const on = !S.config.sendFound; if (on || await ask(T('enviarT'), T('enviarP'), T('enviarB'))) await call('set', { key: 'sendFound', value: on }); },
  skipOpen() { open({ kind: 'skip' }); },
  async unskip(d) { const x = S.skip.find((q) => q.id === d.id); await call('unskip', { id: d.id }); if (x) toast(`${T('voltou')}: ${x.name}`); },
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
  async addPick(d) { const a = sheet.list[+d.i]; await call('add', { path: a.path, name: a.name }); toast(`${T('adicionado')}: ${a.name}`); if (sheet && sheet.list) { sheet.list = sheet.list.filter((x) => x !== a); sheet.did = true; drawSheet(); } },
  startNo: () => call('set', { key: 'askedStart', value: true }),
  async startYes() { await call('set', { key: 'autoStart', value: true }); await call('set', { key: 'askedStart', value: true }); },
  async addPoint() { closeSheet(); const n = await call('pickWindow'); if (n) toast(`${T('adicionado')}: ${n}`); },
  async addBrowse() { if (await call('browse')) closeSheet(); },
  app(d) { open({ kind: 'app', id: d.id }); },
  color(d) { open({ kind: 'color', id: d.id }); },
  async colorSet(d) { await call('color', { id: sheet.id, value: d.i === '' ? null : +d.i }); await loadSum(); render(); },
  async saveName(d) { const a = S.apps.find((x) => x.id === d.id), n = $('#rename').value.trim(); if (a && n && n !== a.name) await call('rename', { id: d.id, name: n }); closeSheet(); },
  async reset(d) { if (await ask(T('zerarT'), T('zerarP') + (S.signed && (S.config.sendFound || !(S.apps.find((x) => x.id === d.id) || {}).auto) ? ' ' + T('todosPCs') : ''), T('zerarY'))) { await call('reset', { id: d.id }); closeSheet(); } },
  async remove(d) { const a = S.apps.find((x) => x.id === d.id) || {}, too = S.signed && (!a.auto || S.config.sendFound) ? ' ' + T('todosPCs') : ''; if (await ask(T('removerT'), T('removerP') + too, T('removerY'))) { closeSheet(); await call('remove', { id: d.id }); } },
  set(d, el) { return call('set', { key: d.key, value: el.getAttribute('aria-checked') !== 'true' }); },
  corner: (d) => call('set', { key: 'barCorner', value: d.c }),
  keyRec(d) { rec = rec === d.k ? null : d.k; render(); },
  async keyClear(d) { rec = null; await call('key', { which: d.k, accel: '' }); },
  async upCheck() { const r = await call('checkUpdate'); if (r === 'new') open({ kind: 'up' }); else toast(T(r === 'refused' ? 'recusada' : 'emDia')); },
  upOpen() { open({ kind: 'up' }); },
  async upSkip() { await call('skipUpdate'); closeSheet(); },
  upInstall: () => call('installUpdate'),
  sitesSet: (d, el) => call('sites', { op: 'set', on: el.getAttribute('aria-checked') !== 'true' }),
  sitesYes: () => call('sites', { op: 'set', on: true }),
  sitesLater: () => call('sites', { op: 'later' }),
  async siteSkip(d) { if (!await ask(T('sitesNaoT'), `${d.site}. ${T('sitesNaoP')}`, T('sitesNaoB'))) return; await call('sites', { op: 'skip', site: d.site }); toast(`${T('sitesParou')}: ${d.site}`); if (page === 'resumo') await drawSum(); },
  async siteUnskip(d) { await call('sites', { op: 'unskip', site: d.site }); toast(`${T('voltou')}: ${d.site}`); },
  sitesSkipOpen() { open({ kind: 'sitesSkip' }); },
  async sitesWipe() { if (await ask(T('sitesApagarT'), T('sitesApagarP'), T('apagarB'))) { await call('sites', { op: 'wipe' }); toast(T('sitesApagado')); if (page === 'resumo') await drawSum(); } },
};
// ---------------------------------------------------------------- habits: this week against the last, days in a row on the goal, the year
Object.assign(TXT, {
  vsMais: ['{t} a mais que na semana passada', '{t} more than last week'], vsMenos: ['{t} a menos que na semana passada', '{t} less than last week'], vsIgual: ['Quase igual à semana passada', 'About the same as last week'],
  vsMaisA: ['{t} a mais que na semana anterior', '{t} more than the week before'], vsMenosA: ['{t} a menos que na semana anterior', '{t} less than the week before'], vsIgualA: ['Quase igual à semana anterior', 'About the same as the week before'],
  vsEsta: ['Esta semana', 'This week'], vsPassada: ['Semana passada', 'Last week'], vsVista: ['Esta', 'This one'], vsAnterior: ['A anterior', 'The one before'], vsAte: ['As duas até {d} às {h}.', 'Both up to {d} at {h}.'], vsFim: ['As duas até o fim de {d}.', 'Both up to the end of {d}.'],
  seq: ['{n} dias seguidos na meta', '{n} days in a row on goal'], seq1: ['1 dia na meta', '1 day on goal'], seqS: ['Dia sem usar o PC não quebra.', 'Days off the PC do not break it.'],
  retroT: ['Retrospectiva de {y}', '{y} in review'], retroS: ['Seu ano em uma tela, para guardar como imagem.', 'Your year on one screen, to keep as an image.'], retroSeu: ['Seu {y} no Tikko', 'Your {y} on Tikko'], retroAno: ['Seu {y}', 'Your {y}'],
  retroHoras: ['horas usando o PC', 'hours using the PC'], retroHorasL: ['horas nos seus programas', 'hours in your programs'], retroDias: ['em {n} dias', 'over {n} days'], retroAgora: ['até hoje', 'so far'],
  retroApp: ['Programa mais usado', 'Most used program'], retroJogo: ['Jogo mais jogado', 'Most played game'], retroDia: ['Dia mais longo', 'Longest day'], retroMes: ['Mês mais cheio', 'Busiest month'], retroMeses: ['Mês a mês', 'Month by month'],
  retroVelho: ['Até {m}, ficou só o total de cada mês. O dia mais longo vem dos meses depois.', 'Up to {m}, only the total of each month was kept. The longest day comes from the months after.'],
  retroSalvar: ['Salvar imagem', 'Save image'], retroSalva: ['Imagem salva: {f}', 'Image saved: {f}'], voltar: ['Voltar', 'Back'],
});
Object.assign(TIPS, {
  vs: ['Compara o mesmo pedaço das duas semanas, para a semana que ainda não acabou não parecer menor.', 'Compares the same part of both weeks, so a week that is not over yet does not look smaller.'],
  seq: ['Conta os dias em que você bateu a meta. Dia sem usar o PC e hoje, enquanto não bateu, não quebram a sequência.', 'Counts the days you reached the goal. Days off the PC, and today until you reach it, do not break the run.'],
  retro: ['Monta a imagem com o que está nesta tela e pergunta onde guardar. Nada é copiado nem enviado.', 'Builds the image from what is on this screen and asks where to keep it. Nothing is copied or sent.'],
});
let H = null, retro = ''; // what the app says about habits; year being shown as a review ('' = none)
const loadHabits = () => call('habits').then((h) => { const was = JSON.stringify(H); H = h; if (JSON.stringify(h) !== was && S && page === 'hoje') render(); }).catch(() => {});
window.app.onState(() => loadHabits()); loadHabits();
// Days in a row on the goal: the ones before today, plus today once reached.
const streakN = () => (S.config.goal && H && H.streak && H.streak.goal === S.config.goal ? H.streak.past + (dayGoal() >= 100 ? 1 : 0) : 0);
const streakText = () => { const n = streakN(); return n ? `${T(n === 1 ? 'seq1' : 'seq').replace('{n}', n)}.<span>${T('seqS')}</span>` : ''; };
const streakLine = () => `<small id="streak" data-tip="seq" ${streakN() ? '' : 'hidden'}>${streakText()}</small>`;
window.app.onTick(() => { const e = $('#streak'); if (!e || !S) return; const t = streakText(); if (e.innerHTML !== t) { e.innerHTML = t; e.hidden = !t; } });
// This week against the last one, with two bars: answers "did I use the PC more or less?".
function vsRow() {
  const v = R.vs; if (!v) return ''; const d = v.cur - v.prev, A = v.live ? '' : 'A', max = Math.max(1, v.cur, v.prev), w = (x) => (x ? Math.max(1, Math.round((x / max) * 100)) : 0);
  const t = Math.abs(d) < 600 ? T('vsIgual' + A) : T((d > 0 ? 'vsMais' : 'vsMenos') + A).replace('{t}', hm(Math.abs(d))), day = new Date(dateOf(R.from).getTime() + (v.day * 24 + 12) * 3600e3).toLocaleDateString(en() ? 'en-US' : 'pt-BR', { weekday: 'long' });
  const bar = (k, x, c) => `<span class="one">${T(k)}</span><i><u class="${c}" style="width:${w(x)}%"></u></i><em class="clock">${hm(x)}</em>`;
  return `<div class="vs" data-tip="vs"><b>${t}</b><div class="vsb">${bar(v.live ? 'vsEsta' : 'vsVista', v.cur, '')}${bar(v.live ? 'vsPassada' : 'vsAnterior', v.prev, 'p')}</div>${v.live ? `<small>${(v.upTo >= 86400 ? T('vsFim') : T('vsAte')).replace('{d}', day).replace('{h}', at(v.upTo))}</small>` : ''}</div>`;
}
// The way in: on the year of the Summary at any time, and on Today in December and January.
const retroIn = (y, sub, act = 'retroOpen') => `<button class="card retroIn" data-act="${act}" data-y="${y}"><img src="${LOGO}" alt=""><span class="grow"><span class="t">${T(sub ? 'retroSeu' : 'retroT').replace('{y}', y)}</span><span class="s">${T('retroS')}</span></span><span class="btn main">${T('ver')}</span></button>`;
const retroAsk = () => (H && H.retro ? `<div class="retroAsk">${retroIn(H.retro, true)}<button class="wb" data-act="retroHide" aria-label="${T('agoraNao')}">${WIN.x}</button></div>` : '');
const retroCard = () => (R.kind === 'year' && R.retro && R.retro.active >= 60 ? retroIn(R.retro.year, false) : '');
const hours = (s) => (s >= 3600 ? Math.round(s / 3600).toLocaleString(en() ? 'en-US' : 'pt-BR') : hm(s));
function retroPage() {
  const r = R.retro, a = (x) => x && who(x.key), cap = (t) => t[0].toUpperCase() + t.slice(1), sum = r.kinds.reduce((t, x) => t + x.secs, 0) || 1, auto = S.config.auto === true;
  const tile = (k, body, n) => `<div class="rt"><small>${T(k)}</small>${body}<span class="h clock">${n}</span></div>`, app = (x) => `<div class="rv">${ico(a(x))}<b class="one">${esc(a(x).name)}</b></div>`;
  const tiles = [r.app && a(r.app) && tile('retroApp', app(r.app), `${hours(r.app.secs)}${r.app.secs >= 3600 ? 'h' : ''}`), r.game && a(r.game) && tile('retroJogo', app(r.game), `${hours(r.game.secs)}${r.game.secs >= 3600 ? 'h' : ''}`),
    r.day && tile('retroDia', `<div class="rv"><b class="one">${esc(dt(r.day.key, { day: 'numeric', month: 'long' }))}</b></div>`, hm(r.day.secs)), r.month && tile('retroMes', `<div class="rv"><b class="one">${esc(cap(dt(r.month.key + '-01', { month: 'long' })))}</b></div>`, `${hours(r.month.secs)}${r.month.secs >= 3600 ? 'h' : ''}`)].filter(Boolean);
  const sub = [R.now ? T('retroAgora') : '', r.old.length ? '' : T('retroDias').replace('{n}', r.days)].filter(Boolean).join(', ');
  const kinds = `<div class="kbar">${r.kinds.map((x) => `<i style="width:${((x.secs / sum) * 100).toFixed(2)}%;background:var(--c${KIND[x.k] ?? 'x'})"></i>`).join('')}</div><div class="legend">${r.kinds.map((x) => `<span>${dot(KIND[x.k] ?? 'x')}${T('k_' + x.k)} <b class="clock">${hours(x.secs)}${x.secs >= 3600 ? 'h' : ''}</b></span>`).join('')}</div>`;
  const old = r.old.length ? `<p class="note">${T('retroVelho').replace('{m}', dt(r.old[r.old.length - 1] + '-01', { month: 'long', year: 'numeric' }))}</p>` : '';
  return `<div class="sumbar"><button class="btn" data-act="retroOff">${T('voltar')}</button><span class="sp"></span><button class="btn main" data-act="retroSave" data-tip="retro">${T('retroSalvar')}</button></div>
    <div class="retro"><div class="rtop"><img src="${LOGO}" alt=""><span>Tikko</span></div><h3>${T('retroAno').replace('{y}', r.year)}</h3>
    <div class="rbig"><b class="clock">${hours(r.active)}</b><span>${r.active >= 3600 ? T(auto ? 'retroHoras' : 'retroHorasL') : ''}</span>${sub ? `<small>${sub}</small>` : ''}</div>
    <div class="rgrid">${tiles.join('')}</div><h4>${T('retroMeses')}</h4>${chart(R)}<h4>${T('categorias')}</h4>${kinds}${old}</div>`;
}
Object.assign(acts, {
  async retroOpen(d) { const y = String(d.y); if (H && H.retro) { H.retro = 0; call('retroSeen', { year: y }).catch(() => {}); } retro = y; per = { kind: 'year', at: y + '-06-01' }; await loadSum(); if (page === 'resumo') render(); else acts.go({ page: 'resumo' }); $('#form').scrollTop = 0; },
  retroOff() { retro = ''; render(); },
  async retroHide(d, el) { const y = el.parentElement.querySelector('[data-y]').dataset.y; H.retro = 0; render(); await call('retroSeen', { year: y }); },
  async retroSave() { const box = $('.retro'); if (!box) return; const c = box.cloneNode(true); c.querySelectorAll('.tip').forEach((e) => e.remove()); const f = await call('retroImage', { html: c.outerHTML, year: retro }); if (f) toast(T('retroSalva').replace('{f}', f)); },
});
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
  const of = e.target.dataset && (e.target.dataset.goalof || e.target.dataset.limitof);
  if (of) { try { await call('goal', { id: of, value: +e.target.value, field: e.target.dataset.limitof ? 'limit' : 'goal' }); } catch (err) { toast(err.message); } return; }
  const kind = e.target.dataset && e.target.dataset.kindof;
  if (kind) { try { await call('kind', { id: kind, value: e.target.value }); } catch (err) { toast(err.message); } return; }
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
  if (e.ctrlKey && !e.altKey && /^[1-9]$/.test(e.key) && PAGES[+e.key - 1] && !sheet) { e.preventDefault(); acts.go({ page: PAGES[+e.key - 1] }); }
  if (e.key === 'Enter' && e.target.closest('dialog') && !e.target.closest('button, select, .rec')) { const m = e.target.closest('dialog').querySelector('.btn.main:not(:disabled)'); if (m) { e.preventDefault(); m.click(); } }
}, true);
$('#sheet').addEventListener('close', () => { sheet = null; });
$('#sheet').addEventListener('cancel', (e) => { if (sheet && sheet.kind === 'up' && S.update && S.update.busy) e.preventDefault(); });

// Every second only the numbers change: the page is not redrawn, so focus is kept.
window.app.onTick((l) => {
  if (!S) return;
  const moved = l.active !== S.live.active || l.why !== S.live.why || l.paused !== S.live.paused || (window.focoMoved && window.focoMoved(S.live, l));
  S.live = l;
  if (moved) { render(); if (page === 'resumo') drawSum(); return; }
  const np = $('#npT'); if (np) np.textContent = npText();
  for (const el of document.querySelectorAll('[data-t]')) el.innerHTML = cells(timeOf(el.dataset.t), hms, el.closest('.row') ? liveOf(el.dataset.t) : '');
  for (const el of document.querySelectorAll('[data-open]')) { const a = S.apps.find((x) => x.id === el.dataset.open), t = a ? openDot(a) : ''; if (el.textContent !== t) el.textContent = t; }
  for (const el of document.querySelectorAll('[data-opens]')) el.textContent = openRow(el.dataset.opens);
  for (const el of document.querySelectorAll('[data-all]')) el.innerHTML = cells(allOf(el.dataset.all), hm);
  if (page === 'resumo' && !per.at && ++sumAge >= 20) { sumAge = 0; drawSum(); }
  if (window.focoTick) window.focoTick(l);
  if (page !== 'hoje') return;
  for (const el of document.querySelectorAll('#page [data-pc]')) el.textContent = (el.dataset.f ? hms : hm)(l.pc[el.dataset.pc]);
  if (++sumAge >= 20) { sumAge = 0; call('strip').then((s) => { S.strip = s; if (page === 'hoje') render(); }).catch(() => {}); }
  for (const el of document.querySelectorAll('[data-goal]')) { const a = S.apps.find((x) => x.id === el.dataset.goal), t = a ? goalText(a) : ''; if (el.textContent !== t) el.textContent = t; }
  if ($('#goalB')) { const g = dayGoal(); $('#goalB').style.width = g + '%'; $('#goalB').parentElement.setAttribute('aria-valuenow', g); $('#goalN').textContent = `${g >= 100 ? T('metaBatida') : T('metaDia')}: ${gl(S.config.goal)}`; }
  if (!$('#total')) return;
  $('#total').textContent = hms(l.day.active); $('#dayIdle').textContent = hms(l.day.idle); $('#dayAll').textContent = hms(l.day.active + l.day.idle);
});
let sumAge = 0;
window.app.onPct((p) => { if (p < 0) return; const e = $('#pct'), n = $('#pctN'), b = $('#pctB'); if (e) e.style.width = p + '%'; if (n) n.textContent = p + '%'; if (b) b.setAttribute('aria-valuenow', p); const pill = $('#updPill'); if (S.update && S.update.busy) { S.update.pct = p; const t = `${T('baixandoPill')} ${p}%`; pill.style.setProperty('--p', p + '%'); pill.querySelectorAll('span, .fill b').forEach((x) => (x.textContent = t)); pill.setAttribute('aria-label', t); } });
// Icons arrive gradually: replaces only the image.
const kept = new Map(); // icons already received: the app sends each one once
function withIcons(s) { for (const a of [...s.apps, ...s.far]) if (a.icon) kept.set(a.path, a.icon); else a.icon = kept.get(a.path) || ''; return s; }
window.app.onIcon(({ path: p, url }) => {
  kept.set(p, url);
  for (const l of [S && S.apps, sheet && sheet.list]) for (const a of l || []) if (a.path === p) a.icon = url;
  for (const e of document.querySelectorAll('.ico[data-path]')) if (e.dataset.path === p) { const i = new Image(); i.alt = ''; i.src = url; e.replaceChildren(i); }
});
window.app.onAskClose(() => { if (!sheet) acts.winClose(); });
window.app.onState((s) => { const was = S && S.update && S.update.busy; S = withIcons(s); showNews();
  if (s.saveErr && !saveTold) toast(T('naoGravou')); saveTold = !!s.saveErr;
  if (was && s.update && s.update.error && !sheet) open({ kind: 'up' });
  if (s.updatedTo && !toldUpdated) { toldUpdated = true; toast(`${T('atualizadoPara')} ${s.updatedTo}`); } if (rangeBusy || document.activeElement?.dataset?.range) return; render(); if (page === 'resumo') drawSum(); });
// Waits for a free screen: never on top of another box.
function showNews() { if (!S.news || sheet || document.querySelector('dialog[open]')) return; const list = S.news; S.news = null; call('newsSeen'); open({ kind: 'news', list }); }
let toldUpdated = false, saveTold = false;
call('state').then((s) => { S = withIcons(s); render(); showNews(); loadSum().catch(() => {}); if (s.updatedTo) { toldUpdated = true; toast(`${T('atualizadoPara')} ${s.updatedTo}`); } });

// Resize borders: the window is transparent, so the app changes its size.
document.querySelectorAll('.rz').forEach((h) => {
  h.addEventListener('pointerdown', (e) => { if (e.button) return; h.setPointerCapture(e.pointerId); window.app.rz({ op: 'start', edge: h.dataset.edge }); });
  h.addEventListener('pointermove', (e) => { if (h.hasPointerCapture(e.pointerId)) window.app.rz({ op: 'move' }); });
  const end = (e) => { if (h.hasPointerCapture(e.pointerId)) h.releasePointerCapture(e.pointerId); window.app.rz({ op: 'end' }); };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
});
