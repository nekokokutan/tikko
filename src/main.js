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
const day = require('./core/day');
const power = require('./core/power');
const kinds = require('./core/kinds');
const habits = require('./core/habits');
const games = require('./core/games'), openTime = require('./core/open'), fileIcon = require('./core/icon');
const render = require('./core/render');
const { createIcons } = require('./conta/cliente/icones');
const present = require('./core/present').createPresent();
const mira = require('./pick');
const { fullscreen } = require('./fullscreen');
const focus = require('./core/focus'), rest = require('./core/rest');

// "Beta" badge next to the name: controlled by "beta" in package.json.
const BETA = require('../package.json').beta === true;
const OTHERS = require('./outros/apps.json');
const ICON = path.join(__dirname, '..', 'build', 'icon.png');
const FILE = () => path.join(app.getPath('userData'), 'tikko.json');
const log = (...a) => { if (DEV) console.log('[tikko]', ...a); };
const L = (pt, en) => (data.config.lang === 'en' ? en : pt);

let data = storeIO.DEFAULTS(), win = null, bar = null, tray = null, quitting = false;
let live = { active: null, why: 'other' }, dirty = false, barHidden = false, barOpen = false;
let saved = null; // icons kept for when the program is not here anymore
let line = null, projects = null, openedAt = 0, renders = null; // timeline of this PC; since when the PC is on; render with nobody at the PC
const kindFound = kinds.createKinds(), kindOf = (a) => a.kind || kindFound(a.path || a.name + '.exe'); // the person's choice wins
const icons = new Map(), keyErr = { pause: false, bar: false };
const update = { info: null, busy: false, pct: -1, error: '', applied: '' };

// ---------------------------------------------------------------- data
let saveErr = false, conta = null;
const save = () => { try { clock.prune(data); clock.paint(data); storeIO.save(FILE(), data); if (line) line.save(); if (saved) saved.save(); if (projects) projects.save(); dirty = false; saveErr = false; if (conta) conta.saved(); } catch (e) { saveErr = true; log('não gravou:', e.message); } };
// The icon Windows gives to a program without one. One kept from before gives its place to the right one.
let blank;
const blankIcon = async () => (blank ??= await app.getFileIcon('C:\\-\\-.exe', { size: 'large' }).then((i) => i.toDataURL(), () => ''));
const dropBlank = async () => { const b = await blankIcon(); if (b) for (const a of data.apps) if (saved.get(a.id) === b) saved.drop(a.id); };
async function iconOf(p) {
  if (icons.has(p)) return icons.get(p);
  let url = '';
  // Missing file (uninstalled program, disconnected drive): no icon, the UI shows the initial. Not cached, so it is retried.
  try { await fs.promises.access(p); } catch { return ''; }
  try { const i = await app.getFileIcon(p, { size: 'large' }); if (!i.isEmpty()) url = i.toDataURL(); } catch { /* same as above */ }
  // Windows answered with the blank icon: reads the one inside the program. None there either: the UI shows the initial.
  if (url && url === await blankIcon()) { url = ''; try { const x = fileIcon.read(p); if (x) url = nativeImage.createFromBitmap(x.pixels, { width: x.size, height: x.size }).toDataURL(); } catch (e) { log('ícone:', e.message); } }
  icons.set(p, url);
  return url;
}
// Game covers: only Steam's own cache on this PC, read once. Test copies look only next to their made-up games.
const covers = new Map(), STEAM = process.env.TIKKO_DATA ? [] : [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map((p) => path.join(p, 'Steam'));
async function coverOf(a) {
  if (!a || !a.path) return ''; if (covers.has(a.path)) return covers.get(a.path); let url = '';
  try { const f = games.coverFile(a.path, STEAM); if (f && (await fs.promises.stat(f)).size < 4e6) url = 'data:image/jpeg;base64,' + (await fs.promises.readFile(f)).toString('base64'); } catch { /* the icon is used */ }
  covers.set(a.path, url); return url;
}
// Cached icons return at once; the others load gradually and reach the UI later.
const iconWait = new Set();
function iconNow(p) {
  if (icons.has(p)) return icons.get(p);
  if (!iconWait.has(p)) { iconWait.add(p); iconOf(p).then((url) => { const x = url && data.apps.find((y) => y.path === p); if (x && !(x.auto && (x.total || 0) + (x.idle || 0) < 60)) saved.put(x.id, url); if (url && win && !win.isDestroyed()) win.webContents.send('icon', { path: p, url }); }).catch(() => {}).finally(() => iconWait.delete(p)); }
  return '';
}
const seen = () => (conta && conta.shown()) || data; // signed in: this PC plus the others
// The programs may know more than the timeline (days from before it existed): in use is never less than what they add up to.
const dayOf = (k, o) => { const d = line.day(k, o), t = clock.dayTotal(data, k); d.pc.use = Math.max(d.pc.use, t.active); d.pc.idle = Math.max(d.pc.idle, t.idle); d.pc.on = Math.max(d.pc.on, d.pc.use + d.pc.idle); return d; };
const today = () => dayOf(clock.dayKey(), { now: new Date(), openedAt });
// all: in use today, adding the other PCs of the account.
const pcNow = () => { const pc = today().pc, k = clock.dayKey(), far = seen() === data ? 0 : Math.max(0, clock.dayTotal(seen(), k).active - clock.dayTotal(data, k).active); return { ...pc, far, all: pc.use + far }; };
// Counting only the ones the person picked: the day adds up the list, not what was found before.
const listDay = () => { const s = seen(), k = clock.dayKey(); if (data.config.auto === true) return clock.dayTotal(s, k); const own = s.apps.filter((a) => !a.auto).map((a) => clock.today(s, a.id)); return { active: own.reduce((n, x) => n + x.active, 0), idle: own.reduce((n, x) => n + x.idle, 0) }; };
const times = () => ({ active: live.active, why: live.why, render: live.render || '', paused: data.config.paused, focus: focusView(), pc: pcNow(), day: listDay(), t: Object.fromEntries(seen().apps.map((a) => [a.id, { ...clock.today(seen(), a.id), all: a.total || 0, allIdle: a.idle || 0, ...(kindOf(a) === 'game' ? { open: openTime.openToday(data, a.id), openAll: openTime.openAll(data, a.id), born: openNow[a.id] || 0 } : {}) }])) });
const skipped = (id) => data.skip.some((x) => x.id === id);
async function snapshot() {
  const apps = [], pic = (a) => { if (a.auto && (a.total || 0) + (a.idle || 0) < 60) return ''; const i = iconNow(a.path); if (i) saved.put(a.id, i); return i || saved.get(a.id); };
  for (const a of data.apps) apps.push({ id: a.id, name: a.name, path: a.path, icon: pic(a), ownColor: a.color !== undefined, goal: a.goal || 0, limit: a.limit || 0, auto: !!a.auto, off: skipped(a.id), kind: kindOf(a) });
  const far = conta ? conta.away().map((a) => ({ id: a.id, name: a.name, path: a.k ? '~' + a.k : '', icon: a.k ? saved.get(a.k) : '', ownColor: a.color !== undefined, kind: a.kind || kindFound(a.k ? 'C:\\' + a.k : a.name + '.exe') })) : [];
  return { far, signed: !!conta && conta.signed(), version: app.getVersion(), beta: BETA, packaged: app.isPackaged, others: OTHERS.map((o) => ({ id: o.id, name: o.name, text: data.config.lang === 'en' ? o.en : o.pt })), updatedTo: updatedTo(), news: newsNow(), maximized: !!normal, config: data.config, sites: sitesState(), displays: screen.getAllDisplays().map((d, i) => ({ id: d.id, n: i + 1, w: d.size.width, h: d.size.height })), apps, live: times(), strip: day.strip(today(), day.secOf(new Date())), rnames: renders.names(data), skip: data.skip, hasLine: line.any(), saveErr, keyErr: { ...keyErr }, projects: projects.state(),
    update: update.info && { version: update.info.version, changes: data.config.lang === 'en' && update.info.changesEn.length ? update.info.changesEn : update.info.changes, busy: update.busy, applied: !!update.applied, pct: update.pct, error: update.error, skipped: data.config.skipped === update.info.version } };
}
// An icon goes to the UI once: the list can be long, and this runs on every change of program.
const sent = new Set();
async function push() { if (win && !win.isDestroyed()) { const s = await snapshot(); for (const a of [...s.apps, ...s.far]) if (a.icon && sent.has(a.path)) delete a.icon; else if (a.icon) sent.add(a.path); win.webContents.send('state', s); } pushBar(); }
// The bar shows the whole list the person made; with everything being counted, only what was used most today.
function barList() {
  if (!data.config.auto) return data.apps.filter((a) => !a.auto); const s = seen(), t = (a) => clock.today(s, a.id).active;
  return data.apps.map((a) => ({ a, n: t(a) })).filter((x) => x.n >= 60 || x.a.id === live.active).sort((x, y) => y.n - x.n).slice(0, 8).map((x) => x.a);
}
function pushBar() {
  if (!bar || bar.isDestroyed()) return;
  const a = data.apps.find((x) => x.id === live.active), list = barList();
  if (barOpen && list.length !== barRows) { barRows = list.length; return styleBar(); }
  // A single number: time in use today. While idle, shows "Idle" and the idle time of the program.
  bar.webContents.send('bar', { name: a ? a.name : '', secs: a ? clock.today(seen(), a.id)[live.why === 'idle' ? 'idle' : 'active'] : listDay().active, paused: data.config.paused, why: live.why, lang: data.config.lang, open: barOpen, focus: data.focus.phase ? focusView() : null,
    apps: list.map((x) => ({ name: x.name, secs: clock.today(seen(), x.id).active, on: x.id === live.active })) });
}

// ---------------------------------------------------------------- clock
// A locked screen counts nothing, not even idle. 'asleep' covers the seconds around suspend and resume.
let asleep = false;
const locked = () => { try { return powerMonitor.getSystemIdleState(60) === 'locked'; } catch { return false; } };
let opens = null, openNow = {}, onSpans, slept = false; // games open now { id: when it started }; when the PC was on (undefined: not read yet)
const gamesOpen = (at) => { const list = data.apps.filter((a) => !skipped(a.id) && (data.config.auto === true || !a.auto) && kindOf(a) === 'game').map((a) => ({ id: a.id, exe: a.path.split('\\').pop().toLowerCase() })); openNow = opens.step(data, at, { games: list, paused: data.config.paused, asleep: slept, on: onSpans === undefined && process.uptime() > 40 ? null : onSpans }); slept = false; };
let fakeOpen = () => []; // self-test only: a test copy never looks at the real games
let lastBeat = 0, carry = 0, barRows = 0, sweptOn = '';
function beat() {
  // Real time since the last beat, so a busy PC loses nothing. A long hole means the PC was asleep.
  const at = Date.now(), gap = at - lastBeat, real = lastBeat && gap > 0 && gap < (slept ? 15000 : 60000) ? gap : 1000; lastBeat = at; carry += real; const secs = Math.floor(carry / 1000); carry -= secs * 1000;
  let fg = { path: '' }, idle = 0;
  try { fg = track.foreground(); idle = track.idleSeconds(); } catch (e) { log('não li a janela em uso:', e.message); }
  if (idle < 3) asleep = false; // there was input: the PC is awake
  // Always the window in front, Tikko included: with Tikko in front, the time is of Tikko, never of the program behind it.
  const own = fg.pid === process.pid, c = data.config, id = clock.idOf(fg.path), off = asleep || locked(), auto = c.auto === true, no = !!id && skipped(id); let app = id && !no && data.apps.find((a) => a.id === id);
  idle = present(idle, c.idleLimit, app ? kindOf(app) : fg.path ? kindFound(fg.path) : '', id);
  const still = c.idleLimit > 0 && idle >= c.idleLimit;
  if (auto && !app && !c.paused && !off && !still && !no && (own || kinds.listable(fg.path))) { app = clock.add(data, fg.path, own ? 'Tikko' : kinds.nameOf(fg.path, { kind: kindFound(fg.path), en: c.lang === 'en' }), true); if (conta) conta.list(); } // signed in, the screen shows another list: it needs the new program too
  // Nobody at the PC: a program rendering takes the time, and the one in front counts nothing.
  const names = c.line && c.auto !== null, rd = renders.now(data, { away: !c.paused && !asleep && (still || off), at, names });
  const args = { path: no ? '' : fg.path, idleSec: idle, idleLimit: c.idleLimit, paused: c.paused, locked: off, auto, secs, now: new Date(at) }, r = rd ? { counted: null, why: 'render' } : secs ? clock.tick(data, args) : { counted: live.active, why: live.why };
  line.add(at - real, at, c.paused ? day.PAUSE : rd ? day.RENDER : off ? day.LOCK : still ? day.IDLE : day.USE, names && (rd || r.counted) ? (rd ? rd.id : r.counted) : ''); renders.count(data, { at, secs, ...r }); dirty = true;
  if (sweptOn !== clock.dayKey()) tidy();
  if (!asleep) gamesOpen(at);
  if (secs && r.counted && conta) conta.count(r, args);
  const other = projects.beat({ path: fg.path, pid: fg.pid, secs, now: args.now, r });
  const changed = other || r.moved || r.counted !== live.active || r.why !== live.why || (rd ? rd.name : '') !== (live.render || '');
  live = { active: r.counted, why: r.why, render: rd ? rd.name : '' };
  sitesBeat(fg, r, secs);
  if (r.counted && !r.why) goals();
  const gone = back({ now: Date.now(), idle, limit: args.idleLimit, locked: args.locked, counting: !!r.counted, paused: args.paused });
  focusBeat(idle, args.locked);
  if (gone && data.config.backNote) notice(L('Você voltou', 'You are back'), L(`Você ficou ${span(gone)} fora, e o tempo em uso ficou pausado.`, `You were away for ${span(gone)}, and time in use was paused.`));
  if (win && !win.isDestroyed() && win.isVisible()) { if (changed) push(); else win.webContents.send('tick', times()); }
  followFullscreen();
  pushBar();
}
// Once a day: drops passing programs and months that are too old.
function tidy() {
  sweptOn = clock.dayKey(); const out = clock.sweep(data); for (const id of out) { line.forget(id); saved.drop(id); if (conta) conta.remove(id); } if (out.length && conta) conta.list(); projects.sweep();
  const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 400); line.prune(clock.dayKey(m).slice(0, 7));
}
// When the PC was turned on and off, including while Tikko was closed.
async function readPower() {
  const ev = await power.read(); if (!ev) { onSpans ??= null; return log('sem o histórico do Windows'); } const now = Date.now(), r = power.spans(ev, now, line.lastSeen);
  onSpans = r.openedAt ? [...r.spans, [r.openedAt, Infinity]] : null;
  line.on(r.openedAt ? [...r.spans, [r.openedAt, now]] : r.spans, line.first() || clock.dayKey()); openedAt = r.openedAt; dirty = true; push();
}
// ---------------------------------------------------------------- notices
// Windows notification, with no sound. Test copies never show one: they only keep it in 'told'.
const told = [], alive = new Set(), back = notices.away();
const span = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h${m ? ` ${m}min` : ''}` : `${m} min`; };
function notice(title, body) {
  told.push({ title, body }); if (process.env.TIKKO_DATA || !Notification.isSupported()) return;
  try { const n = new Notification({ title, body, silent: true, icon: ICON }); alive.add(n); n.on('click', showWindow); for (const e of ['click', 'close', 'failed']) n.on(e, () => alive.delete(n)); n.show(); } catch (e) { log('aviso:', e.message); }
}
const goalList = () => { const s = seen(), k = clock.dayKey(); return [{ id: '', goal: data.config.goal, secs: data.config.goalOf === 'work' ? data.apps.reduce((n, a) => n + (kindOf(a) === 'work' ? clock.today(s, a.id).active : 0), 0) : listDay().active }, ...data.apps.map((a) => ({ id: a.id, name: a.name, goal: a.goal || 0, secs: a.goal ? clock.today(s, a.id).active : 0 }))]; };
function goals(quiet) {
  data.hit = notices.fresh(data.hit, clock.dayKey());
  for (const g of notices.reached(data.hit, goalList())) if (!quiet) notice(L('Meta do dia batida', 'Daily goal reached'), g.id ? `${g.name}: ${span(g.goal * 60)}` : L(`${span(g.goal * 60)} de tempo em uso hoje`, `${span(g.goal * 60)} of time in use today`));
  // Daily limit of a game: only tells, never closes anything.
  for (const g of games.limitsDue(data.hit, data.apps, (id) => clock.today(seen(), id).active)) if (!quiet) { const n = g.app.name, t = span(g.app.limit * 60); notice(g.soon ? L('Faltam 10 minutos', '10 minutes left') : L('Limite do dia', 'Daily limit'), g.soon ? L(`${n}: o limite de hoje é ${t}.`, `${n}: today's limit is ${t}.`) : L(`${n}: você jogou ${t} hoje.`, `${n}: you played ${t} today.`)); }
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
  const w = Math.round(232 * z), h = Math.round((40 + (barOpen ? 8 + Math.max(1, barList().length) * 26 : 0)) * z), gap = 20;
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
const SET = { lang: (v) => (v === 'en' ? 'en' : 'pt'), autoStart: Boolean, autoUpdate: Boolean, backNote: Boolean, askedStart: Boolean, goal: (v) => (notices.isGoal(+v) ? +v : 0), goalOf: (v) => (v === 'work' ? 'work' : 'all'), auto: Boolean, sendFound: Boolean, line: Boolean, bar: Boolean, hideFullscreen: Boolean,
  barCorner: (v) => (['tl', 'tr', 'bl', 'br'].includes(v) ? v : 'tr'), barDisplay: (v) => +v || 0, barSize: (v) => (['s', 'm', 'l'].includes(v) ? v : 'm'), barOpacity: (v) => Math.min(100, Math.max(30, Math.round(+v) || 100)), idleLimit: (v) => ([0, 15, 60, 300].includes(+v) ? +v : 60) };
const fail = (pt, en) => Object.assign(new Error(L(pt, en)), { kind: 'user' });
const actions = {
  newsSeen: () => { data.config.news = ''; save(); },
  state: () => snapshot(),
  summary: ({ kind, at }) => {
    const now = new Date(), r = openTime.openIn(data, clock.renders(data, clock.period(seen(), String(kind), String(at || ''), now, line.first()))), t = clock.dayKey(now);
    // Signed in: what the other PCs counted (or this one before a format) adds to in use and idle; how long the PC was on is only about this one.
    const mine = seen() === data ? r : clock.period(data, String(kind), String(at || ''), now, line.first()), more = (pc) => { pc.far = Math.max(0, r.active - mine.active); pc.use += pc.far; pc.idle += Math.max(0, r.idle - mine.idle); return pc; };
    if (r.kind === 'day') { const d = r.now ? today() : dayOf(r.from), end = r.now ? day.secOf(now) : -1; return { ...r, pc: more(d.pc), strip: day.strip(d, end), blocks: day.blocks(d, end) }; }
    const pc = { on: 0, use: 0, idle: 0, pause: 0, closed: 0, render: 0 }; let any = false;
    for (let d = new Date(r.from + 'T00:00'); clock.dayKey(d) <= (r.to < t ? r.to : t); d.setDate(d.getDate() + 1)) { const k = clock.dayKey(d); if (!line.has(k)) continue; any = true; const x = (k === t ? today() : dayOf(k)).pc; for (const f of Object.keys(pc)) pc[f] += x[f]; }
    return { ...r, pc: any ? more(pc) : null };
  },
  strip: () => day.strip(today(), day.secOf(new Date())),
  // Games of a period: hours, sessions from the timeline and the cover already on this PC.
  games: async ({ kind, at }) => {
    const now = new Date(), s = seen(), r = clock.period(s, String(kind), String(at || ''), now, line.first()), get = (k) => line.day(k), ids = s.apps.filter((a) => kindOf(a) === 'game').map((a) => a.id);
    const g = games.summary({ data: s, r, ids, get, since: games.firstNamed(get, line.first(), clock.dayKey(now)), today: clock.dayKey(now) });
    for (const a of g.apps) a.cover = await coverOf(s.apps.find((x) => x.id === a.id)); return { ...g, from: r.from };
  },
  openApps: async () => { const have = new Set(data.apps.filter((a) => !a.auto).map((a) => a.id)), out = []; for (const a of track.openApps()) if (!have.has(clock.idOf(a.path))) out.push({ ...a, icon: iconNow(a.path) });
    for (const a of [...data.apps].filter((x) => x.auto && (x.total || 0) >= 60).sort((x, y) => y.total - x.total)) { const w = out.find((x) => clock.idOf(x.path) === a.id); if (w) Object.assign(w, { name: a.name, secs: a.total }); else out.push({ path: a.path, name: a.name, icon: iconNow(a.path), secs: a.total }); }
    return out.sort((x, y) => (y.secs || 0) - (x.secs || 0)); },
  add: async ({ path: p, name }) => {
    if (typeof p !== 'string' || !/\.exe$/i.test(p) || !path.isAbsolute(p)) throw fail('Escolha um programa (.exe).', 'Pick a program (.exe).');
    const id = clock.idOf(p), was = data.apps.find((a) => a.id === id && a.auto); data.skip = data.skip.filter((x) => x.id !== id);
    if (was) { if (conta) conta.adopt(was); else delete was.auto; } // already counted by itself: now it is on the list
    else if (!clock.add(data, p, name || kinds.nameOf(p, { kind: kindFound(p), en: data.config.lang === 'en' }))) throw fail('Esse programa já está na lista.', 'That program is already on the list.');
    if (conta) conta.list(); save(); await push(); return true;
  },
  browse: async () => {
    const r = await dialog.showOpenDialog(win, { title: L('Escolher programa', 'Choose a program'), properties: ['openFile'], filters: [{ name: L('Programas', 'Programs'), extensions: ['exe'] }] });
    return r.canceled || !r.filePaths[0] ? null : actions.add({ path: r.filePaths[0] });
  },
  // The window goes away while the user points at the program, and comes back with the answer.
  pickWindow: async () => {
    const vis = win.isVisible(); win.hide(); let r = null;
    try { r = await mira.pick({ lang: data.config.lang, log, show: !process.env.TIKKO_NO_PICK_SHOW, known: (p) => data.apps.some((a) => !a.auto && a.id === clock.idOf(p)) }); } finally { if (vis && !quitting) showWindow(); }
    if (!r) return null; await actions.add({ path: r.path, name: r.name }); return r.name;
  },
  goal: async ({ id, value, field }) => { const a = data.apps.find((x) => x.id === id), f = field === 'limit' ? 'limit' : 'goal'; if (!a) return; if (+value && notices.isGoal(+value)) a[f] = +value; else delete a[f]; goals(true); save(); await push(); }, // field 'limit': daily limit of a game
  kind: async ({ id, value }) => { const a = data.apps.find((x) => x.id === id); if (!a) return; if (kinds.isKind(value) && value !== kindFound(a.path)) a.kind = value; else delete a.kind; save(); await push(); },
  // Stops counting a program and keeps what was counted. 'unskip' goes back.
  stop: async ({ id }) => { const a = data.apps.find((x) => x.id === id); if (a && !skipped(id)) data.skip.push({ id, name: a.name }); save(); beat(); await push(); },
  unskip: async ({ id }) => { data.skip = data.skip.filter((x) => x.id !== id); save(); await push(); },
  wipeLine: async () => { line.wipe(new Date(), openedAt); await push(); },
  rename: async ({ id, name }) => { const a = data.apps.find((x) => x.id === id), n = String(name || '').trim().slice(0, 60); if (!a || !n) throw fail('Digite um nome.', 'Type a name.'); a.name = n; if (conta) conta.rename(id, n); save(); await push(); },
  color: async ({ id, value }) => { if (!(conta && conta.recolor(id, value))) { clock.recolor(data, id, value); if (conta) conta.list(); } save(); await push(); },
  reset: async ({ id }) => { if (skipped(id) && (data.apps.find((x) => x.id === id) || {}).auto) return actions.remove({ id }); clock.reset(data, id); line.forget(id); if (conta) conta.reset(id); save(); await push(); },
  // While everything is counted, a program that was removed would come right back: it goes to the "not recorded" list.
  remove: async ({ id }) => { const a = data.apps.find((x) => x.id === id); if (a && data.config.auto && !data.skip.some((x) => x.id === id)) data.skip.push({ id, name: a.name }); clock.remove(data, id); line.forget(id); saved.drop(id); if (conta) conta.remove(id); save(); await push(); },
  pause: async () => { data.config.paused = !data.config.paused; save(); updateTray(); beat(); await push(); },
  set: async ({ key, value }) => {
    if (!Object.hasOwn(SET, key)) throw new Error('Ajuste desconhecido.');
    data.config[key] = SET[key](value);
    if (key === 'goal') goals(true); // already past it today: nothing to announce
    if (key === 'sendFound' && conta) conta.found(data.config.sendFound);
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
  other: async ({ id }) => { const o = OTHERS.find((x) => x.id === id); if (o) await shell.openExternal(o.url + (data.config.lang === 'en' ? '?lang=en' : '')); }, // the link always comes from our own list
};
// ---------------------------------------------------------------- habits: this week against the last, days in a row on the goal, the year
const habitKind = (id) => { const a = seen().apps.find((x) => x.id === id); return a ? a.kind || kindFound(a.path || a.name + '.exe') : 'other'; };
{
  const summary = actions.summary, set = actions.set;
  actions.summary = (q) => { const r = summary(q), now = new Date(); if (r.kind === 'week') r.vs = habits.compare(seen(), line, { now, at: r.from, all: data.config.auto === true, since: line.first() }); if (r.kind === 'year') r.retro = habits.year(seen(), +r.from.slice(0, 4), habitKind); return r; };
  // Each change of the daily goal is kept, so the days before it are judged by the goal they had.
  actions.set = async (q) => { const was = { goal: data.config.goal, goalOf: data.config.goalOf }; await set(q); if (['goal', 'goalOf'].includes(q.key) && (data.config.goal !== was.goal || data.config.goalOf !== was.goalOf)) { habits.note(data.config, clock.dayKey(), was); save(); } };
}
// The image of the year is drawn in a window that never shows up, from the same page the person sees.
async function retroPng(html) {
  const w = new BrowserWindow({ show: false, width: 1440, height: 900, frame: false, skipTaskbar: true, backgroundColor: '#1b1a1c', webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  try {
    await w.loadFile(path.join(__dirname, 'ui', 'retro.html'));
    const h = await w.webContents.executeJavaScript(`document.querySelector('#snap').innerHTML = ${JSON.stringify(html)}; Promise.all([...document.images].map((i) => i.decode().catch(() => {}))).then(() => document.documentElement.scrollHeight)`);
    w.setContentSize(1440, Math.min(8000, Math.max(200, h))); await new Promise((r) => setTimeout(r, 500));
    return (await w.webContents.capturePage()).toPNG();
  } finally { w.destroy(); }
}
Object.assign(actions, {
  habits: () => { const now = new Date(), y = habits.retroYear(now); return { streak: habits.streak(seen(), { now, work: (id) => habitKind(id) === 'work' }), retro: y && data.config.retroSeen !== y && habits.year(seen(), y, habitKind).active >= 3600 ? y : 0 }; },
  retroSeen: async ({ year }) => { data.config.retroSeen = Math.round(+year) || 0; save(); },
  // PNG through the save box. Never copied or sent anywhere. Hidden tests save it in their own folder, with no box.
  retroImage: async ({ html, year }) => {
    if (typeof html !== 'string' || !html || html.length > 8e6) throw new Error('imagem');
    const name = `Tikko ${Math.round(+year) || new Date().getFullYear()}.png`, file = process.env.TIKKO_SHOT ? path.join(process.env.TIKKO_SHOT, 'salvo-' + name)
      : (await dialog.showSaveDialog(win, { title: L('Salvar imagem', 'Save image'), defaultPath: path.join(app.getPath('pictures'), name), filters: [{ name: L('Imagem PNG', 'PNG image'), extensions: ['png'] }] })).filePath;
    if (!file) return '';
    await fs.promises.writeFile(file, await retroPng(html)); return path.basename(file);
  },
});
// ---------------------------------------------------------------- sites
// Time per site in Chrome and Edge: off until the person turns it on, and only on this PC (sites.json). See core/sites.js.
const sitesCore = require('./core/sites'); let sites = null, sitesReader = null, sitesFake = null; // sitesFake: made-up readings, self-test only
function sitesOf() { if (!sites) { sites = sitesCore.createSites({ file: path.join(app.getPath('userData'), 'sites.json'), read: (h) => (sitesFake || (sitesReader ||= sitesCore.workerRead()).read)(h) }); sites.prune(clock.dayKey()); } return sites; }
function sitesState() { return sitesOf().state(clock.dayKey()); }
function sitesStop() { if (sitesReader) { sitesReader.close(); sitesReader = null; } }
function sitesBeat(fg, r, secs) { if (!sites || !sites.on) return; sites.beat({ hwnd: fg.hwnd, path: fg.path, id: r.counted, active: !!r.counted && !r.why && r.counted === clock.idOf(fg.path), secs, day: clock.dayKey() }); }
actions.sites = async ({ op, site, on, day: k }) => {
  const s = sitesOf();
  if (op === 'day') return DAYKEY.test(String(k)) ? s.day(k) : [];
  if (op === 'set') { s.set(on); if (!on) sitesStop(); } else if (op === 'later') s.answered(); else if (op === 'skip') s.skip(String(site || '')); else if (op === 'unskip') s.unskip(String(site || '')); else if (op === 'wipe') s.wipe(); else throw new Error('Ação desconhecida.');
  s.save(true); await push();
};
const DAYKEY = /^\d{4}-\d\d-\d\d$/;
if (process.env.TIKKO_SHOT) actions.sitesTest = (fake) => { if (fake) sitesFake = fake; return Object.assign(sitesOf(), { running: () => !!sitesReader }); };
setInterval(() => { if (sites) sites.save(); }, 30000);
app.on('before-quit', () => { if (sites) sites.save(); sitesStop(); });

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

// ---------------------------------------------------------------- focus blocks and break reminder
// Both by the real clock, with silent notices. The break reminder never shows over a fullscreen game or video, nor during a focus.
const restState = rest.create(); let fakeFull = null; // the self-test stands in for a fullscreen game
const focusView = () => focus.view(data.focus, Date.now(), clock.dayKey());
const restFull = () => (fakeFull !== null ? fakeFull : fullscreen(log, null, { rects: screen.getAllDisplays().map((d) => screen.dipToScreenRect(null, d.bounds)) }));
function focusBeat(idle, off) {
  const now = Date.now(), e = focus.step(data.focus, now), w = span(data.focus.work * 60), r = span(data.focus.rest * 60);
  if (e && e.ended === 'work') notice(L('Hora da pausa', 'Break time'), e.wait ? L(`Você fez ${w} de foco. Quando quiser, comece a pausa de ${r} no Tikko.`, `You did ${w} of focus. Start the ${r} break in Tikko when you are ready.`) : L(`Você fez ${w} de foco. Descanse ${r}.`, `You did ${w} of focus. Rest for ${r}.`));
  if (e && e.ended === 'rest') notice(L('A pausa acabou', 'The break is over'), e.wait ? L(`Quando quiser, comece o próximo foco de ${w} no Tikko.`, `Start the next ${w} of focus in Tikko when you are ready.`) : L(`O próximo foco de ${w} já começou.`, `The next ${w} of focus has started.`));
  if (e) { save(); push(); }
  const used = rest.check(restState, { now, idle, locked: off, after: data.config.restAfter, busy: !!data.focus.phase, full: restFull });
  if (used) notice(L('Hora de uma pausa curta', 'Time for a short break'), L(`Você está no PC há ${span(used / 1000)} sem parar. Levante, beba água e olhe para longe.`, `You have been at the PC for ${span(used / 1000)} without a break. Stand up, drink some water and look far away.`));
}
SET.restAfter = (v) => (rest.isAfter(+v) ? +v : 0);
actions.focus = async ({ op, work, rest: pause, chain }) => {
  const s = data.focus, now = Date.now();
  if (op === 'start') { if (!focus.start(s, { work: +work, rest: +pause, chain: chain !== false }, now)) throw fail('Escolha o tempo de foco e de pausa.', 'Pick the focus and break times.'); }
  else if (['hold', 'resume', 'go', 'skip', 'stop'].includes(op)) focus[op](s, now);
  else throw new Error('Foco: ação desconhecida.');
  save(); await push();
};

// ---------------------------------------------------------------- updates
// After updating and reopening: one notice, on the first window that asks for the state.
const updatedOnce = process.argv.includes('--updated');
// The installer that brought this version is done: it leaves. One downloaded since the app opened is a newer version, and stays.
if (updatedOnce) { const born = Date.now(); setTimeout(() => { const d = path.join(require('os').tmpdir(), 'Tikko-update'); try { for (const n of fs.readdirSync(d)) if (/\.exe$/i.test(n)) try { if (fs.statSync(path.join(d, n)).mtimeMs < born) fs.unlinkSync(path.join(d, n)); } catch { /* still open: next time */ } } catch { /* nothing left behind */ } }, 90e3); }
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
  data = storeIO.load(FILE()); line = day.createLine({ dir: path.join(app.getPath('userData'), 'linha') }); renders = render.createRender({ line, clock, RENDER: day.RENDER, quiet: !!process.env.TIKKO_SHOT }); opens = openTime.createOpen({ read: (n) => (process.env.TIKKO_SHOT ? fakeOpen(n) : render.look(n)) }); saved = createIcons({ file: path.join(app.getPath('userData'), 'icones.json'), app: 'tikko' });
  projects = require('./projetos')({ file: path.join(app.getPath('userData'), 'projetos.json'), data: () => data, win: () => win, push, log, L, fail }); Object.assign(actions, projects.actions);
  // A program still called by the name of its file ("SilverPalaceClient-Win64-Shipping") gets the name people know.
  for (const a of data.apps) if (a.path && a.name === a.path.split('\\').pop().replace(/\.exe$/i, '')) { const n = kinds.nameOf(a.path, { kind: kindOf(a), en: data.config.lang === 'en' }); if (n && n !== a.name) a.name = n; }
  await dropBlank();
  // Language picked in the installer: applied once over the current one, then the note is deleted.
  try { const f = path.join(app.getPath('userData'), 'idioma'), l = fs.readFileSync(f, 'utf8').trim(); if (l === 'pt' || l === 'en') { data.config.lang = l; save(); } fs.unlinkSync(f); } catch { /* no note */ }
  if (updatedOnce) data.config.news = app.getVersion();
  if (!data.config.lang) data.config.lang = /^pt/i.test(app.getLocale()) ? 'pt' : 'en'; // first run: the Windows language
  const hidden = process.argv.includes('--hidden') || (data.config.quietBack && process.argv.includes('--updated')); data.config.quietBack = false; if (updatedOnce) save(); // kept even if the PC restarts before the window is opened
  if (!process.env.TIKKO_NO_TRAY) { try { tray = new Tray(nativeImage.createFromPath(ICON.replace(/png$/, 'ico'))); tray.on('click', showWindow); updateTray(); } catch (e) { log('sem bandeja:', e.message); } }
  createWindow(!hidden && !process.env.TIKKO_SHOT);
  applyBar(); applyKeys();
  // The user may have disabled it in Task Manager, and the app doesn't undo that.
  // A development copy never touches the real sign-in folder, which every app shares.
  if (app.isPackaged || process.env.TIKKO_DATA) conta = require('./conta/conta-tikko').ligar({ app, saved, win: () => (win && !win.isDestroyed() && !win.webContents.isDestroyed() ? win : null), data: () => data, defaults: storeIO.DEFAULTS, lang: () => data.config.lang, save, changed: () => { updateTray(); applyBar(); styleBar(); applyKeys(); if (conta) conta.told(); push(); }, push, log, test: process.env.TIKKO_DATA ? { url: process.env.CONTA_URL, dir: process.env.CONTA_DIR, pc: process.env.CONTA_PC } : null });
  if (conta) conta.start();
  readAutoStart();
  powerMonitor.on('suspend', () => { asleep = slept = true; openedAt = 0; save(); }); powerMonitor.on('resume', () => { asleep = false; setTimeout(() => readPower().catch((e) => log(e.message)), 10000); });
  readPower().catch((e) => log(e.message));
  setInterval(beat, 1000);
  setInterval(() => { if (!dirty) return; const was = saveErr; save(); if (saveErr !== was) push(); }, 30000);
  if (!process.env.TIKKO_SHOT) { setTimeout(loadNews, 3000); setTimeout(() => checkUpdate().catch(() => {}), 15000); setInterval(() => checkUpdate().catch(() => {}), 6 * 3600 * 1000); setInterval(autoUpdate, 60000); }
  if (process.env.TIKKO_SHOT) require('./selftest')({ foco: { rest: restState, full: (v) => { fakeFull = v; } }, autoUpdate, iconOf, app, win: () => win, bar: () => bar, actions, told, back, goals, mira, line, projects, renders, opens: (f) => { fakeOpen = f; onSpans = null; }, data: () => data, keyErr, dir: process.env.TIKKO_SHOT, quit: () => { quitting = true; app.quit(); } });
});
