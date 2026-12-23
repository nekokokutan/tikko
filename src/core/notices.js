// Decides when to tell the user something: a daily goal was reached, or they are back after a while away.
// No Windows and no UI here: main.js shows the notice.
const GOALS = [0, 15, 30, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720]; // minutes of time in use per day; 0 = no goal
const isGoal = (n) => GOALS.includes(n);
const AWAY = 10 * 60; // seconds away before a notice is worth it

// hit: { day, keys } goals already told today. Each goal is told once a day, even if the app is reopened; a different value is a new goal.
function fresh(hit, day) { return hit && hit.day === day && Array.isArray(hit.keys) ? hit : { day, keys: [] }; }
const key = (id, min) => `${id || '*'}|${min}`;
// list: [{ id, goal, secs }], with id '' for the whole day. Returns the goals that were just reached.
function reached(hit, list) {
  const out = [];
  for (const g of list) if (g.goal && g.secs >= g.goal * 60 && !hit.keys.includes(key(g.id, g.goal))) { hit.keys.push(key(g.id, g.goal)); out.push(g); }
  return out;
}

// Away: locked, asleep, or no input for longer than the idle limit. Only matters if a listed program was being counted.
// Returns the seconds away when the user comes back, or 0.
function away() {
  let since = null, counted = false, was = false;
  return ({ now, idle, limit, locked, counting, paused }) => {
    const gone = locked || (limit > 0 && idle >= limit);
    if (gone && since === null) { since = now - idle * 1000; counted = was && !paused; }
    if (!gone) was = !!counting;
    if (gone || since === null) return 0;
    const secs = Math.round((now - since) / 1000), told = counted && !paused && secs >= AWAY; since = null;
    return told ? secs : 0;
  };
}
module.exports = { GOALS, isGoal, AWAY, fresh, reached, away };
