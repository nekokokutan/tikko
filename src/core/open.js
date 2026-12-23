// How long a game stays open, like Discord and Steam show: from the moment the program started, in front or not.
// It is a number of its own, next to the time in use, and never part of it: with a game open and a chat in front, both are true.
// data.openDays / openMonths: { day: { id: seconds } }. data.open: { id: { born, to } }, ms: when the program that is open started
// and how far it is already counted, so an update or a restart of Tikko loses nothing. Only on this PC.
const { dayKey } = require('./clock');
const EVERY = 5000, HOLE = 5 * 60e3; // how often it looks; a hole this long between two looks means the PC was asleep, even if Windows did not say so

// Seconds of [from, to) that are inside the times the PC was on. on: [[from, to]] in ms, or null when unknown.
const cut = (from, to, on) => (on ? on.map(([a, b]) => [Math.max(a, from), Math.min(b, to)]).filter(([a, b]) => b > a) : [[from, to]]);
function put(data, id, from, to) {
  for (let s = from; s < to;) {
    const d = new Date(s), end = Math.min(to, +new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)), cell = ((data.openDays ||= {})[dayKey(d)] ||= {});
    cell[id] = (cell[id] || 0) + (end - s) / 1000; s = end;
  }
}
// read(exes): [{ id, use: [{ born }] }], as in render.js.
function createOpen({ read, every = EVERY, hole = HOLE }) {
  let at = 0, live = {};
  return {
    // games: [{ id, exe }] to follow; paused: nothing is counted; asleep: the PC slept since the last look;
    // on: when the PC was on, for what happened before Tikko opened. undefined: still being read, wait.
    step(data, now, { games, paused, asleep, on }) {
      if (now - at < every && now >= at && !asleep) return live; const slept = at && (asleep || now - at > hole || now < at); const first = !at; if (on === undefined && games.length) return live;
      at = now; live = {}; const book = (data.open ||= {}); if (!games.length) return live;
      const ids = new Set(games.map((g) => g.id)), born = new Map(); let list = null;
      try { list = read(Object.fromEntries(games.map((g) => [g.exe, g.exe]))); } catch { /* next time */ } if (!list) return live;
      for (const g of list) if (ids.has(g.id)) for (const u of g.use.slice(0, 1)) born.set(g.id, Math.min(born.get(g.id) || Infinity, Math.min(u.born, now)));
      for (const [id, b] of born) {
        const x = book[id], from = Math.max(b, x ? x.to : 0); live[id] = b;
        // Known since before: the hole is sleep and is left out. Seen for the first time, or first look since Tikko opened: goes back to when the game started.
        if (!paused && !(slept && x && !first)) for (const [s, e] of cut(from, now, !x || first ? on : null)) put(data, id, s, e);
        book[id] = { born: b, to: now };
      }
      for (const id of Object.keys(book)) if (!born.has(id) && now - book[id].to > 864e5) delete book[id];
      return live;
    },
  };
}
const sum = (boxes, id, ok = () => true) => boxes.reduce((t, b) => t + Object.entries(b || {}).reduce((n, [k, c]) => n + (ok(k) ? c[id] || 0 : 0), 0), 0);
const openToday = (data, id, now = new Date()) => Math.floor(((data.openDays || {})[dayKey(now)] || {})[id] || 0);
const openAll = (data, id) => Math.floor(sum([data.openDays, data.openMonths], id));
// Adds r.open { id: seconds } to a period from clock.period().
function openIn(data, r) {
  const out = {}, add = (c) => { for (const [id, s] of Object.entries(c)) out[id] = (out[id] || 0) + s; };
  for (const [k, c] of Object.entries(data.openDays || {})) if (k >= r.from && k <= r.to) add(c);
  if (r.kind === 'month' || r.kind === 'year') for (const [k, c] of Object.entries(data.openMonths || {})) if (k >= r.from.slice(0, 7) && k <= r.to.slice(0, 7)) add(c);
  r.open = Object.fromEntries(Object.entries(out).map(([id, s]) => [id, Math.floor(s)]).filter(([, s]) => s >= 60)); return r;
}
module.exports = { EVERY, createOpen, openToday, openAll, openIn };
