// Break reminder: after a long stretch at the PC with no real break, one silent notice. No Electron here: main.js shows it.
// A few minutes away (no input, locked screen or a sleeping PC) is a break and starts the count again.
const AFTER = [0, 45, 60, 90, 120]; // minutes of use in a row; 0 = off, the default
const isAfter = (n) => AFTER.includes(n);
const BREAK = 5 * 60e3; // this long without a sign of the person is a break
const LOOK = 10e3; // while the notice waits for a fullscreen game or video to end, how often to look again

// r: { since: start of the stretch (0 = away), seen: last sign of the person, owed: due but held back by fullscreen, look: next look at the screen }
const create = () => ({ since: 0, seen: 0, owed: false, look: 0 });
// idle: seconds without input (a controller or a playing video count as input). busy: a focus is on, with its own breaks.
// full: asked only when the notice is due. Returns the milliseconds in a row when the notice should show now, or 0.
function check(r, { now, idle, locked, after, busy, full }) {
  const t = locked ? 0 : now - idle * 1000;
  if (t > r.seen) { if (!r.since || t - r.seen >= BREAK) r.since = t; r.seen = t; }
  if (!r.since || now - r.seen >= BREAK) { r.since = 0; r.owed = false; return 0; } // away right now
  if (!isAfter(after) || !after || busy) { r.since = r.seen; r.owed = false; return 0; } // counts from when it is turned on, or the focus ends
  const used = r.seen - r.since;
  if (locked || (!r.owed && used < after * 60e3)) return 0;
  r.owed = true;
  if (now < r.look) return 0;
  if (full()) { r.look = now + LOOK; return 0; } // told once, when the game or video leaves fullscreen
  Object.assign(r, { since: r.seen, owed: false, look: 0 }); // after the notice, another full stretch until the next one
  return used;
}
module.exports = { AFTER, isAfter, BREAK, LOOK, create, check };
