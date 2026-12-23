// Worker thread: reads the address bar away from the app's main thread, so a slow browser never stalls the clock.
// Only the site name goes back.
const { parentPort } = require('worker_threads');
const { createReader } = require('./uia'), { domainOf } = require('./sites');
let reader = null;
parentPort.on('message', ({ id, hwnd }) => {
  let out;
  try { reader = reader || createReader(); const r = reader.read(hwnd); out = { id, hwnd, kind: r.kind, site: r.kind === 'normal' ? domainOf(r.text) : '' }; } catch { out = { id, hwnd, kind: 'error', site: '' }; }
  parentPort.postMessage(out);
});
