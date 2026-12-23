// When the PC was turned on and off, from Windows' own event history (System log). Read only, no admin rights needed.
// It also covers the time Tikko was closed, and a PC that went off without warning.
const { execFile } = require('child_process'), path = require('path');
const ON = new Set(['Microsoft-Windows-Kernel-General 12', 'Microsoft-Windows-Power-Troubleshooter 1', 'Microsoft-Windows-Kernel-Power 107', 'EventLog 6005']), OFF = new Set(['Microsoft-Windows-Kernel-General 13', 'Microsoft-Windows-Kernel-Power 42', 'EventLog 6006']);
const QUERY = "*[System[(Provider[@Name='Microsoft-Windows-Kernel-General'] and (EventID=12 or EventID=13)) or (Provider[@Name='Microsoft-Windows-Kernel-Power'] and (EventID=42 or EventID=107)) or (Provider[@Name='Microsoft-Windows-Power-Troubleshooter'] and EventID=1) or (Provider[@Name='EventLog'] and (EventID=6005 or EventID=6006))]]";

function parse(xml) {
  const out = [];
  for (const [, ev] of String(xml).matchAll(/<Event [^>]*>([\s\S]*?)<\/Event>/g)) {
    const name = /<Provider Name='([^']+)'/.exec(ev), id = /<EventID[^>]*>(\d+)</.exec(ev), at = /SystemTime='([^']+)'/.exec(ev); if (!name || !id || !at) continue;
    const k = `${name[1]} ${id[1]}`, t = Date.parse(at[1]); if (Number.isFinite(t) && (ON.has(k) || OFF.has(k))) out.push({ at: t, on: ON.has(k), boot: k.endsWith('General 12') });
  }
  return out.sort((a, b) => a.at - b.at || a.on - b.on);
}
// events -> { spans: [[from, to]], openedAt } in ms. openedAt: since when it is on now, 0 = unknown.
// lastSeen(from, to): last sign of life, for a PC that lost power.
function spans(events, now, lastSeen = () => 0) {
  const out = []; let since = 0;
  for (const e of events) {
    if (e.at > now) continue;
    if (!e.on) { if (since) { out.push([since, e.at]); since = 0; } continue; }
    if (since && !e.boot) continue; // still the same start
    if (since) { const end = lastSeen(since, e.at); if (end > since) out.push([since, end]); }
    since = e.at;
  }
  return { spans: out, openedAt: since };
}
function read(run = execFile) {
  return new Promise((ok) => run(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wevtutil.exe'), ['qe', 'System', '/q:' + QUERY, '/f:xml', '/rd:true', '/c:200'], { windowsHide: true, timeout: 15000, maxBuffer: 8 << 20 }, (e, text) => ok(e ? null : parse(text))));
}
module.exports = { parse, spans, read };
