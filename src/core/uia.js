// Reads the site of the active tab from the address bar of Chrome and Edge, through UI Automation.
// Walks only the panels above the page, never the page itself: touching the page would turn on the
// browser's full accessibility mode (slower browser), and it would stay on.
// Hands back the site name only. The text of the bar never leaves this file.
let api = null;
const PATH = new Set(['BrowserRootView', 'NonClientView', 'BrowserFrameViewWin', 'BrowserView', 'TopContainerView', 'ToolbarView', 'EdgeToolbarView', 'ToolbarView::ContainerView', 'LocationBarView']);
function load() {
  if (api) return api;
  const koffi = require('koffi'), ole = koffi.load('ole32.dll'), aut = koffi.load('oleaut32.dll'), u = koffi.load('user32.dll');
  koffi.struct('TikkoGuid', { a: 'uint32', b: 'uint16', c: 'uint16', d: koffi.array('uint8', 8) });
  const guid = (s) => { const h = s.replace(/[{}-]/g, ''), d = []; for (let i = 16; i < 32; i += 2) d.push(parseInt(h.slice(i, i + 2), 16)); return { a: parseInt(h.slice(0, 8), 16), b: parseInt(h.slice(8, 12), 16), c: parseInt(h.slice(12, 16), 16), d }; };
  const P = (sig) => koffi.proto(sig);
  api = {
    koffi, guid,
    init: ole.func('int32 __stdcall CoInitializeEx(void *r, uint32 mode)'),
    create: ole.func('int32 __stdcall CoCreateInstance(TikkoGuid *cls, void *outer, uint32 ctx, TikkoGuid *iid, _Out_ void **obj)'),
    free: aut.func('void __stdcall SysFreeString(void *s)'),
    size: aut.func('uint32 __stdcall SysStringLen(void *s)'),
    pidOf: u.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32 *pid)'),
    // vtable slots
    unk: P('uint32 __stdcall TikkoRelease(void *self)'),
    qi: P('int32 __stdcall TikkoQI(void *self, TikkoGuid *iid, _Out_ void **obj)'),
    fromHandle: P('int32 __stdcall TikkoFromHandle(void *self, intptr_t hwnd, _Out_ void **el)'),
    getPtr: P('int32 __stdcall TikkoGetPtr(void *self, _Out_ void **out)'),
    getEl: P('int32 __stdcall TikkoGetEl(void *self, void *el, _Out_ void **out)'),
    getInt: P('int32 __stdcall TikkoGetInt(void *self, _Out_ int32 *out)'),
    putInt: P('int32 __stdcall TikkoPutInt(void *self, int32 v)'),
    patternAs: P('int32 __stdcall TikkoPatternAs(void *self, int32 id, TikkoGuid *iid, _Out_ void **out)'),
    CLSID: guid('{FF48DBA4-60EF-4201-AA87-54103EEF594E}'), IID: guid('{30CBE57D-D9D0-452A-AB13-7AC5AC4825EE}'), IID2: guid('{34723AFF-0C9D-49D0-9896-7AB52DF8CD8A}'), IIDV: guid('{A94CD8B1-0844-4CD6-9D2D-640537AB39E9}'),
  };
  return api;
}
const slot = (obj, i) => { const k = load().koffi, vt = k.decode(obj, 'void *'); return k.decode(vt, i * k.sizeof('void *'), 'void *'); };
const call = (obj, i, proto, ...args) => load().koffi.call(slot(obj, i), proto, obj, ...args);
const release = (obj) => { if (obj) call(obj, 2, load().unk); };
const ok = (hr) => hr >= 0;
function bstr(obj, i, proto) { const o = [null]; if (!ok(call(obj, i, proto, o)) || !o[0]) return ''; try { const n = Math.min(load().size(o[0]), 4096); return n ? load().koffi.decode(o[0], 'char16_t', n) : ''; } finally { load().free(o[0]); } }
// IUIAutomationElement slots
const EL = { name: 23, cls: 30, focus: 26, patternAs: 14 }, WALK = { first: 4, next: 6 };

function createReader() {
  const a = load(); a.init(null, 0); // multithreaded apartment: this runs in a worker thread
  const o = [null]; if (!ok(a.create(a.CLSID, null, 1, a.IID, o)) || !o[0]) throw new Error('UI Automation indisponível');
  const uia = o[0];
  // A stuck browser never holds the reader for long. AutoSetFocus off: reading never moves the focus.
  const o2 = [null]; if (ok(call(uia, 0, a.qi, a.IID2, o2)) && o2[0]) { call(o2[0], 59, a.putInt, 0); call(o2[0], 61, a.putInt, 1500); call(o2[0], 63, a.putInt, 1500); release(o2[0]); }
  const w = [null]; call(uia, 14, a.getPtr, w); const walker = w[0]; if (!walker) throw new Error('UI Automation indisponível');
  const cache = new Map(); // hwnd -> { pid, bar, kind }
  // Children of el, one by one: each() answers 'keep' (found, stop here), 'hold' (keep it and go on) or nothing.
  const kids = (el, each) => { const c = [null]; call(walker, WALK.first, a.getEl, el, c); let k = c[0]; while (k) { const r = each(k); if (r === 'keep') return; const n = [null]; call(walker, WALK.next, a.getEl, k, n); if (r !== 'hold') release(k); k = n[0]; } };
  // Address bar: one step at a time, only into the known panels above the page.
  function find(root) {
    let el = root, bar = null, rootName = null, mine = [];
    for (let depth = 0; depth < 12 && el && !bar; depth++) {
      let next = null;
      kids(el, (k) => {
        const c = bstr(k, EL.cls, a.getPtr);
        if (c === 'OmniboxViewViews') { bar = k; return 'keep'; }
        if (c === 'BrowserRootView') rootName = rootName === null ? bstr(k, EL.name, a.getPtr) : '\u0000'; // two roots: unsure
        if (!next && PATH.has(c)) { next = k; return 'hold'; }
        return '';
      });
      if (next) mine.push(next);
      el = next;
    }
    for (const x of mine) release(x);
    return { bar, rootName };
  }
  // Normal window: the root name ends with the browser name. Incognito and InPrivate add a mark after it.
  const kindOf = (rootName) => { if (rootName === null || rootName === '\u0000') return 'unsure'; const r = rootName.replace(/​/g, '').trim(); return /(Google Chrome|Microsoft Edge)$/.test(r) ? 'normal' : /\)$/.test(r) ? 'private' : 'unsure'; };
  function drop(h) { const c = cache.get(h); if (c && c.bar) release(c.bar); cache.delete(h); }
  // { kind: normal | private | unsure | typing, text } ; text only for a normal window that is not being typed in.
  function read(hwnd) {
    const p = [0]; a.pidOf(hwnd, p);
    let c = cache.get(hwnd);
    if (c && c.pid !== p[0]) { drop(hwnd); c = null; }
    if (!c) {
      const r = [null]; if (!ok(call(uia, 6, a.fromHandle, hwnd, r)) || !r[0]) return { kind: 'unsure' };
      let f; try { f = find(r[0]); } finally { release(r[0]); }
      c = { pid: p[0], bar: f.bar, kind: f.bar ? kindOf(f.rootName) : 'unsure' };
      if (c.kind !== 'normal' && c.bar) { release(c.bar); c.bar = null; } // nothing else is ever read from it
      if (cache.size >= 16) drop(cache.keys().next().value);
      cache.set(hwnd, c);
    }
    if (c.kind !== 'normal') return { kind: c.kind };
    const f = [0]; if (!ok(call(c.bar, EL.focus, a.getInt, f))) { drop(hwnd); return { kind: 'unsure' }; }
    if (f[0]) return { kind: 'typing' };
    const v = [null]; if (!ok(call(c.bar, EL.patternAs, a.patternAs, 10002, a.IIDV, v)) || !v[0]) { drop(hwnd); return { kind: 'unsure' }; }
    try { return { kind: 'normal', text: bstr(v[0], 4, a.getPtr) }; } finally { release(v[0]); }
  }
  function close() { for (const h of [...cache.keys()]) drop(h); release(walker); release(uia); }
  return { read, close };
}
module.exports = { createReader };
