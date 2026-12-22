// "Click its window": covers every screen with a thin veil, shows which program is under the mouse and returns the one clicked.
// The veil takes the click, so the program never receives it. No mouse or keyboard hooks.
const { BrowserWindow, ipcMain, screen } = require('electron'), path = require('path');
const track = require('./core/track');
let busy = null, stop = null;

// lang: 'pt' | 'en'. known(path): already on the list. Resolves to { path } or null when cancelled.
function pick({ lang, known, log, show = true }) {
  if (busy) return busy;
  let done, last = null; const wins = [], off = [];
  const end = (r) => { if (!stop) return; stop = null; off.forEach((f) => f()); wins.forEach((w) => { if (!w.isDestroyed()) w.destroy(); }); busy = null; done(r); };
  busy = new Promise((ok) => { done = ok; }); stop = () => end(null);
  const on = (name, fn) => { const h = (e, m) => { const w = wins.find((x) => !x.isDestroyed() && x.webContents === e.sender); if (w) fn(w, m); }; ipcMain.on(name, h); off.push(() => ipcMain.removeListener(name, h)); };
  // What is under a point of the veil, with its frame in the coordinates of that veil.
  const under = (w, m) => {
    const b = w.getBounds(), p = screen.dipToScreenPoint({ x: Math.round(b.x + (+m.x || 0)), y: Math.round(b.y + (+m.y || 0)) });
    let t = null; try { t = track.at(p.x, p.y); } catch (e) { log('mira:', e.message); }
    if (!t) return null;
    const r = screen.screenToDipRect(null, { x: t.rect.left, y: t.rect.top, width: t.rect.right - t.rect.left, height: t.rect.bottom - t.rect.top });
    return { hwnd: t.hwnd, path: t.path, name: t.name, state: t.state === 'ok' && known(t.path) ? 'have' : t.state, x: r.x - b.x, y: r.y - b.y, w: r.width, h: r.height };
  };
  on('pick-move', (w, m) => { const u = under(w, m), k = u ? `${u.hwnd}|${u.x}|${u.y}|${u.w}|${u.h}|${w.id}` : ''; if (k === last) return; last = k; for (const x of wins) if (!x.isDestroyed()) x.webContents.send('pick', x === w && u ? { ...u, path: undefined } : null); });
  on('pick-click', (w, m) => { const u = under(w, m); if (u && u.state === 'ok') end({ path: u.path, name: u.name }); });
  on('pick-cancel', () => end(null));
  const gone = () => end(null); screen.on('display-removed', gone); off.push(() => screen.removeListener('display-removed', gone));
  const at = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id;
  for (const d of screen.getAllDisplays()) {
    const w = new BrowserWindow({ ...d.bounds, show: false, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false, title: 'Tikko',
      webPreferences: { preload: path.join(__dirname, 'ui', 'pick-preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
    wins.push(w); w.setAlwaysOnTop(true, 'screen-saver'); w.setBounds(d.bounds);
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault());
    w.on('closed', () => { end(null); });
    w.loadFile(path.join(__dirname, 'ui', 'pick.html'), { query: { lang, main: d.id === at ? '1' : '' } });
    w.once('ready-to-show', () => { if (w.isDestroyed() || !show) return; if (d.id === at) { w.show(); w.focus(); } else w.showInactive(); });
  }
  return busy;
}
module.exports = { pick, active: () => !!busy, cancel: () => { if (stop) stop(); } };
