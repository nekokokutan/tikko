// Focus blocks: work for a while, then a short break, again and again until the person ends it. By the real clock,
// so a sleeping PC or a closed window changes nothing. No Electron here: main.js shows the notices.
// s: { work, rest: minutes; chain: the next phase starts by itself; phase: '' (off) | 'work' | 'rest';
//      from: when the phase began, moved forward by the time it stayed paused; held: when it was paused (0 = running);
//      wait: the phase is ready and waits for the person; day, done: blocks of focus finished on that day }
const { dayKey } = require('./clock');
const PLANS = [[25, 5], [50, 10], [90, 15]];
const WORKS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90, 105, 120, 150, 180], RESTS = [1, 2, 3, 5, 10, 15, 20, 25, 30, 45, 60];
const LATE = 60e3; // a phase that ended this long ago ended while the PC slept or Tikko was closed: the next one waits for the person
const isDay = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k), isTime = (n) => Number.isFinite(n) && n > 0;

// From the file, or a fresh one: anything odd turns the focus off and keeps the rest.
function clean(x) {
  const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {}, ok = WORKS.includes(o.work) && RESTS.includes(o.rest);
  const s = { work: ok ? o.work : 50, rest: ok ? o.rest : 10, chain: o.chain !== false, phase: '', from: 0, held: 0, wait: false, day: isDay(o.day) ? o.day : '', done: Number.isInteger(o.done) && o.done > 0 ? o.done : 0 };
  if ((o.phase === 'work' || o.phase === 'rest') && isTime(o.from)) Object.assign(s, { phase: o.phase, from: o.from, held: isTime(o.held) ? o.held : 0, wait: o.wait === true });
  return s;
}
const len = (s, phase = s.phase) => (phase === 'rest' ? s.rest : s.work) * 60e3;
function start(s, { work, rest, chain }, now) {
  if (!WORKS.includes(work) || !RESTS.includes(rest)) return false;
  Object.assign(s, { work, rest, chain: chain !== false, phase: 'work', from: now, held: 0, wait: false });
  return true;
}
const hold = (s, now) => { if (s.phase && !s.wait && !s.held) s.held = now; };
const resume = (s, now) => { if (s.held) { s.from += now - s.held; s.held = 0; } };
const go = (s, now) => { if (s.wait) Object.assign(s, { from: now, held: 0, wait: false }); }; // starts the phase that was waiting
const skip = (s, now) => { if (s.phase === 'rest') Object.assign(s, { phase: 'work', from: now, held: 0, wait: false }); }; // back to work before the break ends
const stop = (s) => Object.assign(s, { phase: '', from: 0, held: 0, wait: false });

// Called every second. Returns what just ended, or null. A block of focus counts on the day it ended.
function step(s, now) {
  if (!s.phase || s.held || s.wait) return null;
  const end = s.from + len(s); if (now < end) return null;
  const ended = s.phase, late = now - end > LATE;
  if (ended === 'work') { const k = dayKey(new Date(end)); if (s.day !== k) { s.day = k; s.done = 0; } s.done++; }
  s.phase = ended === 'work' ? 'rest' : 'work'; s.wait = !s.chain || late; s.from = s.wait ? now : end;
  return { ended, next: s.phase, wait: s.wait };
}
const done = (s, today) => (s.day === today ? s.done : 0);
// What the screens show. left: seconds still to go in the phase (rounded up, so it reads 50:00 at the start).
function view(s, now, today) {
  const total = len(s) / 1000, left = !s.phase ? 0 : s.wait ? total : Math.max(0, Math.ceil((s.from + len(s) - (s.held || now)) / 1000));
  return { phase: s.phase, wait: s.wait, held: !!s.held, left, total, work: s.work, rest: s.rest, chain: s.chain, done: done(s, today) };
}
module.exports = { PLANS, WORKS, RESTS, LATE, clean, start, hold, resume, go, skip, stop, step, done, view };
