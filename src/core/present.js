// Someone can be at the PC without touching the mouse or keyboard: playing with a controller, or watching a video.
// Only asked when the program in front is a game, a browser or a video player and the mouse has been still for a while.
let api = null;
function load() {
  if (api) return api; const koffi = require('koffi'); koffi.struct('TikkoPad', { packet: 'uint32', rest: koffi.array('uint8', 12) });
  let pad = null; try { pad = koffi.load('xinput1_4.dll').func('uint32 __stdcall XInputGetState(uint32 i, _Out_ TikkoPad *s)'); } catch { /* no controller support */ }
  return api = { pad, power: koffi.load('powrprof.dll').func('int32 __stdcall CallNtPowerInformation(int32 level, void *i, uint32 il, _Out_ uint32 *o, uint32 ol)') };
}
// Changes whenever a button or stick of any Xbox-style controller moves.
function padMark() { const a = load(); if (!a.pad) return ''; let out = ''; for (let i = 0; i < 4; i++) { const s = {}; if (a.pad(i, s) === 0) out += `${i}:${s.packet} `; } return out; }
// A program asked Windows to keep the screen on, as every player and browser does while a video plays.
function screenHeld() { const o = [0]; return load().power(16, null, 0, o, 4) === 0 && !!(o[0] & 2); }

const FILM = 3 * 3600; // longest time without input that still counts as watching
// Returns the seconds without a sign of the person, given what is in front.
function createPresent({ pad = padMark, held = screenHeld, now = Date.now } = {}) {
  let mark = '', moved = 0, was = '';
  return (idle, limit, kind, id = '') => {
    if (id !== was) { was = id; mark = ''; moved = 0; }
    if (!(limit > 0) || idle < Math.min(5, limit)) { mark = ''; return idle; }
    try {
      if (kind === 'game') { const m = pad(); if (mark && m && m !== mark) moved = now(); mark = m; return moved ? Math.min(idle, (now() - moved) / 1000) : idle; }
      if ((kind === 'video' || kind === 'web') && idle >= limit && idle < FILM && held()) return 0;
    } catch { /* counts only the mouse and keyboard */ }
    return idle;
  };
}
module.exports = { createPresent, padMark, screenHeld };
