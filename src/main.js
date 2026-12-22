// Tikko: tracks how long you spend in each program.
// No keyboard hooks, and it never takes focus from what the user is doing.
// Started by the installer or from Installed apps: opens only the setup window, apart from the app.
require('./core/erros'); // first of all: unexpected errors go to a file, never to a dialog
if (process.argv.some((a) => a === '--setup' || a.startsWith('--setup=') || a === '--setup-uninstall')) { require('./setup/main'); return; }
const { app, BrowserWindow, Notification, Tray, Menu, ipcMain, dialog, globalShortcut, nativeImage, powerMonitor, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');

if (process.env.TIKKO_DATA) app.setPath('userData', process.env.TIKKO_DATA);
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
const DEV = !app.isPackaged || !!process.env.TIKKO_DATA;
app.setAppUserModelId(DEV ? 'com.nekokokutan.tikko.dev' : 'com.nekokokutan.tikko');

const clock = require('./core/clock');
const storeIO = require('./core/store');
const track = require('./core/track');
const updater = require('./core/updater');
const notices = require('./core/notices');
const mira = require('./pick');
const { fullscreen } = require('./fullscreen');

// "Beta" badge next to the name: controlled by "beta" in package.json.
const BETA = require('../package.json').beta === true;
const OTHERS = require('./outros/apps.json');
const ICON = path.join(__dirname, '..', 'build', 'icon.png');
const FILE = () => path.join(app.getPath('userData'), 'tikko.json');
const log = (...a) => { if (DEV) console.log('[tikko]', ...a); };
const L = (pt, en) => (data.config.lang === 'en' ? en : pt);

let data = storeIO.DEFAULTS(), win = null, bar = null, tray = null, quitting = false;
let live = { active: null, why: 'other' }, dirty = false, barHidden = false, barOpen = false;
const icons = new Map(), keyErr = { pause: false, bar: false };
const update = { info: null, busy: false, pct: -1, error: '', applied: '' };

// ---------------------------------------------------------------- data
let saveErr = false, conta = null;
const save = () => { try { clock.prune(data); storeIO.save(FILE(), data); dirty = false; saveErr = false; if (conta) conta.saved(); } catch (e) { saveErr = true; log('não gravou:', e.message); } };
async function iconOf(p) {
  if (icons.has(p)) return icons.get(p);
  let url = '';
  // Missing file (uninstalled program, disconnected drive): no icon, the UI shows the initial. Not cached, so it is retried.
  try { await fs.promises.access(p); } catch { return ''; }
  try { const i = await app.getFileIcon(p, { size: 'large' }); if (!i.isEmpty()) url = i.toDataURL(); } catch { /* same as above */ }
  icons.set(p, url);
  return url;
}
// Cached icons return at once; the others load gradually and reach the UI later.
const iconWait = new Set();
function iconNow(p) {
  if (icons.has(p)) return icons.get(p);
  if (!iconWait.has(p)) { iconWait.add(p); iconOf(p).then((url) => { if (url && win && !win.isDestroyed()) win.webContents.send('icon', { path: p, url }); }).catch(() => {}).finally(() => iconWait.delete(p)); }
  return '';
}
const seen = () => (conta && conta.shown()) || data; // signed in: this PC plus the others
const times = () => ({ active: live.active, why: live.why, paused: data.config.paused, day: clock.dayTotal(seen(), clock.dayKey()), t: Object.fromEntries(seen().apps.map((a) => [a.id, { ...clock.today(seen(), a.id), all: a.total || 0, allIdle: a.idle || 0 }])) });
async function snapshot() {
  const apps = [];
  for (const a of data.apps) apps.push({ id: a.id, name: a.name, path: a.path, icon: iconNow(a.path), ownColor: a.color !== undefined, goal: a.goal || 0 });
  const far = conta ? conta.away().map((a) => ({ id: a.id, name: a.name, path: '', icon: '', ownColor: a.color !== undefined })) : [];
  return { far, signed: !!conta && conta.signed(), version: app.getVersion(), beta: BETA, packaged: app.isPackaged, others: OTHERS.map((o) => ({ id: o.id, name: o.name, text: data.config.lang === 'en' ? o.en : o.pt })), updatedTo: updatedTo(), news: newsNow(), maximized: !!normal, config: data.config, displays: screen.getAllDisplays().map((d, i) => ({ id: d.id, n: i + 1, w: d.size.width, h: d.size.height })), apps, live: times(), saveErr, keyErr: { ...keyErr },
    update: update.info && { version: update.info.version, changes: data.config.lang === 'en' && update.info.changesEn.length ? update.info.changesEn : update.info.changes, busy: update.busy, applied: !!update.applied, pct: update.pct, error: update.error, skipped: data.config.skipped === update.info.version } };
}
async function push() { if (win && !win.isDestroyed()) win.webContents.send('state', await snapshot()); pushBar(); }
function pushBar() {
  if (!bar || bar.isDestroyed()) return;
  const a = data.apps.find((x) => x.id === live.active);
  // A single number: active time today. While idle, shows "Idle" and the idle time of the program.
  bar.webContents.send('bar', { name: a ? a.name : '', secs: a ? clock.today(seen(), a.id)[live.why === 'idle' ? 'idle' : 'active'] : clock.dayTotal(seen(), clock.dayKey()).active, paused: data.config.paused, why: live.why, lang: data.config.lang, open: barOpen,
    apps: data.apps.map((x) => ({ name: x.name, secs: clock.today(seen(), x.id).active, on: x.id === live.active })) });
}

// ---------------------------------------------------------------- clock
// A locked screen counts nothing, not even idle. 'asleep' covers the seconds around suspend and resume.
let asleep = false;
const locked = () => { try { return powerMonitor.getSystemIdleState(60) === 'locked'; } catch { return false; } };
function beat() {
  let fg = { path: '' }, idle = 0;
  try { fg = track.foreground(); idle = track.idleSeconds(); } catch (e) { log('não li a janela em uso:', e.message); }
  if (idle < 3) asleep = false; // there was input: the PC is awake
  const args = { path: fg.path, idleSec: idle, idleLimit: data.config.idleLimit, paused: data.config.paused, locked: asleep || locked() }, r = clock.tick(data, args);
  if (r.counted && conta) conta.count(r, args);
  const changed = r.moved || r.counted !== live.active || r.why !== live.why;
  live = { active: r.counted, why: r.why };
  if (r.counted) dirty = true;
  if (r.counted && !r.why) goals();
  const gone = back({ now: Date.now(), idle, limit: args.idleLimit, locked: args.locked, counting: !!r.counted, paused: args.paused });
  if (gone && data.config.backNote) notice(L('Você voltou', 'You are back'), L(`Você ficou ${span(gone)} fora, e o tempo ativo ficou pausado.`, `You were away for ${span(gone)}, and active time was paused.`));
  if (win && !win.isDestroyed() && win.isVisible()) { if (changed) push(); else win.webContents.send('tick', times()); }
  followFullscreen();
  pushBar();
}
// ---------------------------------------------------------------- notices
// Windows notification, with no sound. Test copies never show one: they only keep it in 'told'.
const told = [], alive = new Set(), back = notices.away();
const span = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h${m ? ` ${m}min` : ''}` : `${m} min`; };
function notice(title, body) {
  told.push({ title, body }); if (process.env.TIKKO_DATA || !Notification.isSupported()) return;
  try { const n = new Notification({ title, body, silent: true, icon: ICON }); alive.add(n); n.on('click', showWindow); for (const e of ['click', 'close', 'failed']) n.on(e, () => alive.delete(n)); n.show(); } catch (e) { log('aviso:', e.message); }
}
const goalList = () => { const s = seen(), k = clock.dayKey(); return [{ id: '', goal: data.config.goal, secs: clock.dayTotal(s, k).active }, ...data.apps.map((a) => ({ id: a.id, name: a.name, goal: a.goal || 0, secs: a.goal ? clock.today(s, a.id).active : 0 }))]; };
function goals(quiet) {
  data.hit = notices.fresh(data.hit, clock.dayKey());
  for (const g of notices.reached(data.hit, goalList())) if (!quiet) notice(L('Meta do dia batida', 'Daily goal reached'), g.id ? `${g.name}: ${span(g.goal * 60)}` : L(`${span(g.goal * 60)} de tempo ativo hoje`, `${span(g.goal * 60)} of active time today`));
}
// The bar hides for fullscreen games and videos and comes back without taking focus.
function followFullscreen() {
  if (!bar || bar.isDestroyed()) return;
  const hide = data.config.hideFullscreen && fullscreen(log, bar.getBounds());
  if (hide && !barHidden) { barHidden = true; bar.hide(); } else if (!hide && barHidden) { barHidden = false; bar.showInactive(); }
}

// ---------------------------------------------------------------- floating bar
function openBar() {
  if (bar && !bar.isDestroyed()) return;
  barOpen = false;
  const { x, y, width: w, height: h } = barBounds();
  bar = new BrowserWindow({ width: w, height: h, x, y, show: false, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, focusable: false, alwaysOnTop: true, hasShadow: false, title: 'Tikko', icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'ui', 'bar-preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  bar.setAlwaysOnTop(true, 'floating');
  bar.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  bar.webContents.on('will-navigate', (e) => e.preventDefault());
  bar.loadFile(path.join(__dirname, 'ui', 'bar.html'));
  bar.once('ready-to-show', () => { barHidden = false; styleBar(); bar.showInactive(); pushBar(); });
  // Dragged with the mouse: switches to the free position.
  bar.on('moved', () => { if (placing) return; const [bx, by] = bar.getPosition(); data.config.barPos = { x: bx, y: by }; if (data.config.barCorner !== 'free') { data.config.barCorner = 'free'; push(); } dirty = true; });
  // "Close" in the Windows menu (right click on the bar) means the user turned it off: the option follows, in the app and in the tray.
  // Closing from outside (installer, Windows shutting down) leaves the option alone: the bar returns when the app opens.
  const mine = bar;
  try { bar.hookWindowMessage(0x0112, (w) => { if ((Number(w.readUInt32LE(0)) & 0xFFF0) === 0xF060) setImmediate(() => { if (!quitting) actions.set({ key: 'bar', value: false }).catch((e) => log(e.message)); }); }); } catch (e) { log('sem menu da barrinha:', e.message); }
  bar.on('closed', () => { if (bar === mine) bar = null; });
}
const ZOOM = { s: 0.85, m: 1, l: 1.25 };
let placing = false;
// Bar position: a corner of the chosen monitor or a free spot. When open, it shows the list and grows towards the screen.
function barBounds() {
  const c = data.config, z = ZOOM[c.barSize] || 1, all = screen.getAllDisplays();
  const d = all.find((m) => m.id === c.barDisplay) || screen.getPrimaryDisplay(), a = d.workArea;
  const w = Math.round(232 * z), h = Math.round((40 + (barOpen ? 8 + Math.max(1, data.apps.length) * 26 : 0)) * z), gap = 20;
  if (c.barCorner === 'free' && c.barPos) {
    let { x, y } = c.barPos;
    const on = all.some((m) => x + w > m.bounds.x + 40 && x < m.bounds.x + m.bounds.width - 40 && y >= m.bounds.y && y < m.bounds.y + m.bounds.height - 20);
    if (on) return { x, y, width: w, height: h };
  }
  const corner = c.barCorner === 'free' ? 'tr' : c.barCorner; // monitor no longer there: back to the corner
  return { x: corner[1] === 'l' ? a.x + gap : a.x + a.width - w - gap, y: corner[0] === 't' ? a.y + gap : a.y + a.height - h - gap, width: w, height: h };
}
function styleBar() {
  if (!bar || bar.isDestroyed()) return;
  bar.webContents.setZoomFactor(ZOOM[data.config.barSize] || 1);
  bar.setOpacity(Math.min(1, Math.max(0.3, data.config.barOpacity / 100)));
  placing = true; bar.setBounds(barBounds()); setTimeout(() => { placing = false; }, 200);
  pushBar();
}
const closeBar = () => { if (bar && !bar.isDestroyed()) bar.destroy(); bar = null; };
const applyBar = () => (data.config.bar ? openBar() : closeBar());

// ---------------------------------------------------------------- shortcuts
// Only what the user picks. Windows reports at once if another program owns the combination.
const ACCEL = /^((Ctrl|Alt|Shift|Super)\+)+([A-Z0-9]|F([1-9]|1[0-9]|2[0-4])|Space|Tab|Up|Down|Left|Right|Home|End|PageUp|PageDown|Insert|Delete|[`\-=[\]\\;',./])$/;
function applyKeys() {
  globalShortcut.unregisterAll();
  const run = { pause: () => actions.pause(), bar: () => actions.set({ key: 'bar', value: !data.config.bar }) };
  for (const k of ['pause', 'bar']) {
    const acc = data.config.keys[k];
    keyErr[k] = false;
    if (!acc) continue;
    let ok = false;
    try { ok = ACCEL.test(acc) && globalShortcut.register(acc, () => { run[k](); }); } catch { ok = false; }
    keyErr[k] = !ok;
  }
}

// ---------------------------------------------------------------- UI actions
const SET = { lang: (v) => (v === 'en' ? 'en' : 'pt'), autoStart: Boolean, autoUpdate: Boolean, backNote: Boolean, askedStart: Boolean, goal: (v) => (notices.isGoal(+v) ? +v : 0), bar: Boolean, hideFullscreen: Boolean,
  barCorner: (v) => (['tl', 'tr', 'bl', 'br'].includes(v) ? v : 'tr'), barDisplay: (v) => +v || 0, barSize: (v) => (['s', 'm', 'l'].includes(v) ? v : 'm'), barOpacity: (v) => Math.min(100, Math.max(30, Math.round(+v) || 100)), idleLimit: (v) => ([0, 15, 60, 300].includes(+v) ? +v : 60) };
const fail = (pt, en) => Object.assign(new Error(L(pt, en)), { kind: 'user' });
const actions = {
  newsSeen: () => { data.config.news = ''; save(); },
  state: () => snapshot(),
  summary: ({ kind, at }) => clock.period(seen(), String(kind), String(at || '')),
  openApps: async () => { const have = new Set(data.apps.map((a) => a.id)), out = []; for (const a of track.openApps()) if (!have.has(clock.idOf(a.path))) out.push({ ...a, icon: iconNow(a.path) }); return out; },
  add: async ({ path: p, name }) => {
    if (typeof p !== 'string' || !/\.exe$/i.test(p) || !path.isAbsolute(p)) throw fail('Escolha um programa (.exe).', 'Pick a program (.exe).');
    if (!clock.add(data, p, name)) throw fail('Esse programa já está na lista.', 'That program is already on the list.');
    if (conta) conta.list(); save(); await push(); return true;
  },
  browse: async () => {
    const r = await dialog.showOpenDialog(win, { title: L('Escolher programa', 'Choose a program'), properties: ['openFile'], filters: [{ name: L('Programas', 'Programs'), extensions: ['exe'] }] });
    return r.canceled || !r.filePaths[0] ? null : actions.add({ path: r.filePaths[0] });
  },
  // The window goes away while the user points at the program, and comes back with the answer.
  pickWindow: async () => {
    const vis = win.isVisible(); win.hide(); let r = null;
    try { r = await mira.pick({ lang: data.config.lang, log, show: !process.env.TIKKO_NO_PICK_SHOW, known: (p) => data.apps.some((a) => a.id === clock.idOf(p)) }); } finally { if (vis && !quitting) showWindow(); }
    if (!r) return null; await actions.add({ path: r.path, name: r.name }); return r.name;
  },
  goal: async ({ id, value }) => { const a = data.apps.find((x) => x.id === id); if (!a) return; if (+value && notices.isGoal(+value)) a.goal = +value; else delete a.goal; goals(true); save(); await push(); },
  rename: async ({ id, name }) => { const a = data.apps.find((x) => x.id === id), n = String(name || '').trim().slice(0, 60); if (!a || !n) throw fail('Digite um nome.', 'Type a name.'); a.name = n; if (conta) conta.rename(id, n); save(); await push(); },
  color: async ({ id, value }) => { if (!(conta && conta.recolor(id, value))) { clock.recolor(data, id, value); if (conta) conta.list(); } save(); await push(); },
  reset: async ({ id }) => { clock.reset(data, id); if (conta) conta.reset(id); save(); await push(); },
  remove: async ({ id }) => { clock.remove(data, id); if (conta) conta.remove(id); save(); await push(); },
  pause: async () => { data.config.paused = !data.config.paused; save(); updateTray(); beat(); await push(); },
  set: async ({ key, value }) => {
    if (!Object.hasOwn(SET, key)) throw new Error('Ajuste desconhecido.');
    data.config[key] = SET[key](value);
    if (key === 'goal') goals(true); // already past it today: nothing to announce
    if (key === 'bar') applyBar();
    if (key.startsWith('bar') && key !== 'bar') styleBar();
    if (key === 'autoStart') applyAutoStart();
    if (key === 'lang' || key === 'bar') updateTray(); // the tray check mark follows the app and the shortcut
    if (key === 'lang' && conta) conta.told(); // the account texts follow the language
    save(); await push();
  },
  key: async ({ which, accel }) => {
    if (!['pause', 'bar'].includes(which)) throw new Error('Atalho desconhecido.');
    const acc = String(accel || '');
    if (acc && !ACCEL.test(acc)) throw fail('Use Ctrl, Alt ou Shift junto com uma tecla.', 'Use Ctrl, Alt or Shift with a key.');
    if (acc && Object.entries(data.config.keys).some(([k, v]) => k !== which && v === acc)) throw fail('Essa combinação já está no outro atalho.', 'That combination is already used by the other shortcut.');
    data.config.keys[which] = acc; applyKeys(); save(); await push();
    if (keyErr[which]) throw fail('Outro programa já usa essa combinação. Escolha outra.', 'Another program already uses that combination. Pick another one.');
  },
  checkUpdate: async () => { await checkUpdate(true); return update.info ? 'new' : updater.refused() ? 'refused' : 'none'; },
  skipUpdate: async () => { if (update.info) { data.config.skipped = update.info.version; save(); await push(); } },
  installUpdate: async () => { installUpdate(); },
  win: async ({ op, seen }) => {
    if (op === 'min') win.minimize();
    else if (op === 'max') toggleMax();
    else if (op === 'close') { if (seen) { data.config.seenTray = true; save(); } win.hide(); }
  },
  quit: async () => leave(),
  site: async () => { await shell.openExternal('https://github.com/nekokokutan/tikko'); },
  other: async ({ id }) => { const o = OTHERS.find((x) => x.id === id); if (o) await shell.openExternal(o.url); }, // the link always comes from our own list
};
ipcMain.handle('call', async (e, name, args) => {
  if (!win || e.sender !== win.webContents || !Object.hasOwn(actions, name)) return { ok: false, error: 'Ação desconhecida.' };
  try { return { ok: true, data: await actions[name](args || {}) }; } catch (err) {
    if (!err.kind) log('Erro em', name, err.stack || String(err));
    return { ok: false, error: err.kind ? err.message : L('Não deu certo. Tente de novo.', 'That did not work. Try again.'), kind: err.kind };
  }
});
ipcMain.on('bar-pause', (e) => { if (bar && e.sender === bar.webContents) actions.pause(); });
ipcMain.on('bar-open', (e) => { if (bar && e.sender === bar.webContents) showWindow(); });
ipcMain.on('bar-list', (e) => { if (bar && e.sender === bar.webContents) { barOpen = !barOpen; styleBar(); } });

// ---------------------------------------------------------------- updates
// After updating and reopening: one notice, on the first window that asks for the state.
const updatedOnce = process.argv.includes('--updated');
const updatedTo = () => (updatedOnce && process.uptime() < 120 ? app.getVersion() : ''); // the UI shows it once; it may not have been ready to listen yet
updater.setLog((m) => log(m));
// "What's new" after an update, also when it updated by itself with nobody looking. Kept until the window is really open.
let fresh = null;
async function loadNews() {
  const c = data.config; if (!c.news) return; if (c.news !== app.getVersion()) { c.news = ''; return; }
  if (!fresh) { try { fresh = await updater.news('tikko', app.getVersion()); } catch (e) { log('novidades:', e.message); return; } if (!fresh) return; } // offline: next time the window opens
  push();
}
const newsNow = () => (fresh && data.config.news && win && !win.isDestroyed() && win.isVisible() ? (data.config.lang === 'en' && fresh.en.length ? fresh.en : fresh.pt) : null);
async function checkUpdate(manual) {
  if (update.busy) return;
  try { update.info = await updater.check('tikko', app.getVersion()); update.error = ''; } catch (e) { log('atualização:', e.message); if (manual) throw fail('Não consegui falar com o GitHub. Veja a internet e tente de novo.', 'Could not reach GitHub. Check your connection and try again.'); }
  await push();
}
// One click: downloads while the app stays in use, installs silently and reopens. Data is saved first.
let tried = '';
function autoUpdate() {
  const c = data.config, st = { on: c.autoUpdate, version: update.info && update.info.version, skipped: c.skipped, tried, busy: update.busy, working: false, idle: powerMonitor.getSystemIdleTime(), full: false };
  if (!updater.canAuto(st)) return;
  try { st.full = fullscreen(log, null, { rects: screen.getAllDisplays().map((d) => screen.dipToScreenRect(null, d.bounds)), onError: true }); } catch { st.full = true; }
  if (updater.canAuto(st)) { tried = st.version; installUpdate(true).catch((e) => log(e.message)); }
}
async function installUpdate(auto) {
  if (!update.info || update.busy) return;
  update.busy = true; update.error = ''; update.pct = 0; await push();
  try {
    const file = await updater.download(update.info, (p) => { update.pct = p; if (win && !win.isDestroyed()) win.webContents.send('update-pct', p); });
    save();
    // Hidden tests install nothing: they only record that this point was reached.
    if (process.env.TIKKO_SHOT) { update.busy = false; update.applied = file; return push(); }
    // The user came back during the download: keep it ready and try again later.
    if (auto && powerMonitor.getSystemIdleTime() < 60) { update.busy = false; tried = ''; return push(); }
    data.config.quietBack = !!auto && !(win && !win.isDestroyed() && win.isVisible()); save(); // it was in the tray: reopen in the tray
    try { await updater.run(file, process.env.TIKKO_DATA ? ['--updated', '/S'] : undefined); } catch (e) { update.busy = false; update.error = L('O Windows não deixou abrir o instalador. Nada foi alterado.', 'Windows did not allow the installer to open. Nothing was changed.'); log(e.message); return push(); }
    quitting = true; app.quit();
  } catch (e) { update.busy = false; update.error = L('Não consegui baixar a atualização. Nada foi alterado.', 'Could not download the update. Nothing was changed.'); log(e.message); await push(); }
}

// ---------------------------------------------------------------- window, tray, startup
// Shows the real state: the user may have changed it in Task Manager while the app was open.
function readAutoStart() { if (!DEV) data.config.autoStart = !!app.getLoginItemSettings({ path: process.execPath, args: ['--hidden'] }).executableWillLaunchAtLogin; }
function applyAutoStart() { if (!DEV) app.setLoginItemSettings({ openAtLogin: !!data.config.autoStart, path: process.execPath, args: ['--hidden'] }); }
// Quit by the user: disappears at once and sends the last times before closing.
async function leave() {
  if (quitting) return; quitting = true; save(); if (win && !win.isDestroyed()) win.hide(); closeBar();
  try { if (conta) await conta.bye(); } catch (e) { log(e.message); }
  app.quit();
}
function showWindow() {
  if (!win || win.isDestroyed()) return createWindow(true);
  if (win.isMinimized()) win.restore();
  readAutoStart(); win.show(); win.focus(); loadNews(); push();
}
const GAP = 24, MIN = { w: 640, h: 520 };
let normal = null; // bounds before maximizing; null = normal window
function toggleMax() {
  if (!win || win.isDestroyed()) return;
  if (normal) { win.setBounds(normal); normal = null; }
  else { normal = win.getBounds(); win.setBounds(screen.getDisplayMatching(normal).workArea); }
  push();
}
// Border resize: the page sends the edge and the mouse position.
let rz = null;
ipcMain.on('rz', (e, m) => {
  if (!win || e.sender !== win.webContents || normal || !m) return;
  if (m.op === 'start' && /^[nsew]{1,2}$/.test(String(m.edge))) { rz = { edge: m.edge, b: win.getBounds(), p: screen.getCursorScreenPoint() }; return; }
  if (m.op === 'end') { rz = null; return; }
  if (m.op !== 'move' || !rz) return;
  const p = screen.getCursorScreenPoint(), dx = p.x - rz.p.x, dy = p.y - rz.p.y, b = { ...rz.b }, mw = MIN.w + 2 * GAP, mh = MIN.h + 2 * GAP;
  if (rz.edge.includes('e')) b.width = Math.max(mw, rz.b.width + dx);
  if (rz.edge.includes('s')) b.height = Math.max(mh, rz.b.height + dy);
  if (rz.edge.includes('w')) { b.width = Math.max(mw, rz.b.width - dx); b.x = rz.b.x + rz.b.width - b.width; }
  if (rz.edge.includes('n')) { b.height = Math.max(mh, rz.b.height - dy); b.y = rz.b.y + rz.b.height - b.height; }
  win.setBounds(b);
});
function createWindow(show) {
  // The page draws its own frame (corners, border, shadow) inside a transparent window with a GAP margin,
  // so resizing and maximizing are handled here and not by Windows.
  const area = screen.getPrimaryDisplay().workArea; // small screen: the window opens fully inside it
  win = new BrowserWindow({ width: Math.max(MIN.w + 2 * GAP, Math.min(960 + 2 * GAP, area.width)), height: Math.max(MIN.h + 2 * GAP, Math.min(760 + 2 * GAP, area.height)), show: false, title: 'Tikko', icon: ICON,
    frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, resizable: false, maximizable: false,
    webPreferences: { preload: path.join(__dirname, 'ui', 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.removeMenu();
  if (process.env.TIKKO_DATA) { win.on('page-title-updated', (e) => e.preventDefault()); win.setTitle('Tikko (TESTE)'); }
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => { if (show) win.show(); });
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    // First time: the app explains that it keeps running in the tray, then hides.
    if (!data.config.seenTray && win.isVisible()) return win.webContents.send('ask-close');
    win.hide();
  });
  // Double click on the drag area: Windows sends WM_NCLBUTTONDBLCLK.
  try { win.hookWindowMessage(0x00A3, () => toggleMax()); } catch (e) { log('sem dois cliques:', e.message); }
}
function updateTray() {
  if (!tray) return;
  tray.setToolTip(data.config.paused ? L('Tikko (pausado)', 'Tikko (paused)') : 'Tikko');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: L('Abrir o Tikko', 'Open Tikko'), click: showWindow },
    { label: data.config.paused ? L('Retomar contagem', 'Resume counting') : L('Pausar contagem', 'Pause counting'), click: () => actions.pause() },
    { label: L('Barrinha na tela', 'Floating bar'), type: 'checkbox', checked: !!data.config.bar, click: () => actions.set({ key: 'bar', value: !data.config.bar }) },
    { type: 'separator' },
    { label: L('Sair', 'Quit'), click: () => leave() },
  ]));
}

app.on('second-instance', showWindow);
app.on('window-all-closed', () => { /* stays in the tray */ });
app.on('before-quit', () => { quitting = true; globalShortcut.unregisterAll(); save(); });

app.whenReady().then(async () => {
  data = storeIO.load(FILE());
  // Language picked in the installer: applied once over the current one, then the note is deleted.
  try { const f = path.join(app.getPath('userData'), 'idioma'), l = fs.readFileSync(f, 'utf8').trim(); if (l === 'pt' || l === 'en') { data.config.lang = l; save(); } fs.unlinkSync(f); } catch { /* no note */ }
  if (updatedOnce) data.config.news = app.getVersion();
  if (!data.config.lang) data.config.lang = /^pt/i.test(app.getLocale()) ? 'pt' : 'en'; // first run: the Windows language
  const hidden = process.argv.includes('--hidden') || (data.config.quietBack && process.argv.includes('--updated')); data.config.quietBack = false;
  if (!process.env.TIKKO_NO_TRAY) { try { tray = new Tray(nativeImage.createFromPath(ICON.replace(/png$/, 'ico'))); tray.on('click', showWindow); updateTray(); } catch (e) { log('sem bandeja:', e.message); } }
  createWindow(!hidden && !process.env.TIKKO_SHOT);
  applyBar(); applyKeys();
  // The user may have disabled it in Task Manager, and the app doesn't undo that.
  // A development copy never touches the real sign-in folder, which every app shares.
  if (app.isPackaged || process.env.TIKKO_DATA) conta = require('./conta/conta-tikko').ligar({ app, win: () => (win && !win.isDestroyed() && !win.webContents.isDestroyed() ? win : null), data: () => data, defaults: storeIO.DEFAULTS, lang: () => data.config.lang, save, changed: () => { updateTray(); applyBar(); styleBar(); applyKeys(); if (conta) conta.told(); push(); }, push, log, test: process.env.TIKKO_DATA ? { url: process.env.CONTA_URL, dir: process.env.CONTA_DIR, pc: process.env.CONTA_PC } : null });
  if (conta) conta.start();
  readAutoStart();
  powerMonitor.on('suspend', () => { asleep = true; }); powerMonitor.on('resume', () => { asleep = false; });
  setInterval(beat, 1000);
  setInterval(() => { if (!dirty) return; const was = saveErr; save(); if (saveErr !== was) push(); }, 30000);
  if (!process.env.TIKKO_SHOT) { setTimeout(loadNews, 3000); setTimeout(() => checkUpdate().catch(() => {}), 15000); setInterval(() => checkUpdate().catch(() => {}), 6 * 3600 * 1000); setInterval(autoUpdate, 60000); }
  if (process.env.TIKKO_SHOT) require('./selftest')({ autoUpdate, iconOf, app, win: () => win, bar: () => bar, actions, told, back, goals, mira, data: () => data, keyErr, dir: process.env.TIKKO_SHOT, quit: () => { quitting = true; app.quit(); } });
});
