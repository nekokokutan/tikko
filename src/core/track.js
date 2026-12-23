// Asks Windows which program is in use and how long ago the last input was.
// Query only: no keyboard or mouse hooks, so no keystroke passes through here.
let api = null;
function load() {
  if (api) return api;
  const koffi = require('koffi'), k = koffi.load('kernel32.dll'), u = koffi.load('user32.dll'), d = koffi.load('dwmapi.dll');
  koffi.struct('TikkoFrame', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
  koffi.struct('TikkoInput', { cbSize: 'uint32', dwTime: 'uint32' });
  return api = {
    fg: u.func('intptr_t __stdcall GetForegroundWindow()'),
    pidOf: u.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32 *pid)'),
    open: k.func('intptr_t __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)'),
    full: k.func('bool __stdcall QueryFullProcessImageNameW(intptr_t h, uint32 flags, _Out_ uint16 *name, _Inout_ uint32 *size)'),
    close: k.func('bool __stdcall CloseHandle(intptr_t h)'),
    last: u.func('bool __stdcall GetLastInputInfo(_Inout_ TikkoInput *info)'),
    now: k.func('uint32 __stdcall GetTickCount()'),
    top: u.func('intptr_t __stdcall GetTopWindow(intptr_t hwnd)'), after: u.func('intptr_t __stdcall GetWindow(intptr_t hwnd, uint32 cmd)'),
    visible: u.func('bool __stdcall IsWindowVisible(intptr_t hwnd)'), long: u.func('int32 __stdcall GetWindowLongW(intptr_t hwnd, int32 index)'),
    title: u.func('int32 __stdcall GetWindowTextLengthW(intptr_t hwnd)'), text: u.func('int32 __stdcall GetWindowTextW(intptr_t hwnd, _Out_ uint16 *text, int32 max)'), ancestor: u.func('intptr_t __stdcall GetAncestor(intptr_t hwnd, uint32 flags)'),
    rect: u.func('bool __stdcall GetWindowRect(intptr_t hwnd, _Out_ TikkoFrame *r)'), minimized: u.func('bool __stdcall IsIconic(intptr_t hwnd)'), child: u.func('intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, str16 cls, str16 title)'),
    frame: d.func('int32 __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint32 attr, _Out_ TikkoFrame *value, uint32 size)'),
    cloaked: d.func('int32 __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint32 attr, _Out_ int32 *value, uint32 size)'),
  };
}
function pathOf(pid) {
  const a = load(), h = a.open(0x1000, false, pid); // query access only, no memory reads
  if (!h) return '';
  try { const b = new Uint16Array(1024), n = [1024]; return a.full(h, 0, b, n) ? String.fromCharCode(...b.subarray(0, n[0])) : ''; } finally { a.close(h); }
}
// Store app: the frame belongs to Windows, the program is the window inside it.
function inside(h) { const a = load(), k = a.child(h, 0, 'Windows.UI.Core.CoreWindow', null), q = [0]; if (!k) return ''; a.pidOf(k, q); return q[0] ? pathOf(q[0]) : ''; }
// Program of the foreground window: { pid, path, hwnd } ('' when Windows denies access, such as elevated programs).
function foreground() {
  const a = load(), h = a.fg();
  if (!h) return { pid: 0, path: '' };
  const p = [0]; a.pidOf(h, p); let path = p[0] ? pathOf(p[0]) : '';
  if (/\\applicationframehost\.exe$/i.test(path)) path = inside(h) || path;
  return { pid: p[0], path, hwnd: Number(h) };
}
// Title of the window in front and of the main window that owns it. Only called for the programs of core/titles.js, and only with projects on.
function titles(pid) {
  const a = load(), h = a.fg(), p = [0]; if (!h) return []; a.pidOf(h, p); if (p[0] !== pid) return []; // the person has just changed windows
  const read = (w) => { const b = new Uint16Array(1024), n = a.text(w, b, 1024); return String.fromCharCode(...b.subarray(0, Math.max(0, n))); }, main = a.ancestor(h, 3); return main && main !== h ? [read(h), read(main)] : [read(h)];
}
function idleSeconds() {
  const a = load(), i = { cbSize: 8, dwTime: 0 };
  if (!a.last(i)) return 0;
  return Math.max(0, ((a.now() - i.dwTime) >>> 0) / 1000);
}
const SYSTEM = /\\(explorer|applicationframehost|textinputhost|systemsettings|shellexperiencehost|searchhost|startmenuexperiencehost|lockapp|tikko|electron)\.exe$/i;
// For the picker: programs with a visible window, without duplicates.
function openApps() {
  const a = load(), out = new Map();
  for (let h = a.top(0), n = 0; h && n < 3000; h = a.after(h, 2), n++) {
    if (!a.visible(h) || !a.title(h) || a.long(h, -20) & 0x80) continue;
    const c = [0]; if (a.cloaked(h, 14, c, 4) === 0 && c[0]) continue;
    const p = [0]; a.pidOf(h, p);
    if (!p[0] || p[0] === process.pid) continue;
    const path = pathOf(p[0]);
    if (!path || SYSTEM.test(path) || out.has(path.toLowerCase())) continue;
    out.set(path.toLowerCase(), { path, name: path.split('\\').pop().replace(/\.exe$/i, '') });
  }
  return [...out.values()].sort((x, y) => x.name.localeCompare(y.name));
}
// Window under a point of the screen, ours left out: { hwnd, rect, path, name, state }. state: ok, system (part of Windows), denied (elevated programs).
function at(x, y) {
  const a = load();
  for (let h = a.top(0), n = 0; h && n < 3000; h = a.after(h, 2), n++) {
    if (!a.visible(h) || a.minimized(h)) continue;
    const ex = a.long(h, -20); if (ex & 0x20) continue; // clicks go through it
    const r = {}; if (a.frame(h, 9, r, 16) !== 0 && !a.rect(h, r)) continue; // without the invisible resize border
    if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) continue;
    const c = [0]; if (a.cloaked(h, 14, c, 4) === 0 && c[0]) continue;
    const p = [0]; a.pidOf(h, p); if (p[0] === process.pid) continue;
    let path = p[0] ? pathOf(p[0]) : '';
    if (/\\applicationframehost\.exe$/i.test(path)) path = inside(h) || path;
    const name = path.split('\\').pop().replace(/\.exe$/i, '');
    return { hwnd: Number(h), rect: r, path, name: SYSTEM.test(path) ? '' : name, state: !path ? 'denied' : SYSTEM.test(path) ? 'system' : 'ok' };
  }
  return null;
}
module.exports = { at, titles, foreground, idleSeconds, openApps, SYSTEM };
