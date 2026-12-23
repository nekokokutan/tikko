// Single file, written with a rename: a power cut never leaves it half written.
const fs = require('fs'), path = require('path');
const { ALL_BOXES, dayKey, remap, paint } = require('./clock'), { isGoal } = require('./notices'), { isKind } = require('./kinds'), focus = require('./focus'), { isAfter } = require('./rest');

const DEFAULTS = () => ({
  v: 2, idleSince: '',
  config: { lang: '', autoStart: false, bar: false, barPos: null, barCorner: 'tr', barDisplay: 0, barSize: 'm', barOpacity: 100, hideFullscreen: true, idleLimit: 60, keys: { pause: '', bar: '' }, paused: false, skipped: '', autoUpdate: true, goal: 0, backNote: true, quietBack: false, news: '', askedStart: false, seenTray: false,
    auto: null, sendFound: true, line: true, goalOf: 'all', restAfter: 0 }, // restAfter: break reminder, see rest.js // auto: count every program; null = has a list from before this existed and has not answered yet
  skip: [], // [{ id, name }] programs never to be recorded
  hit: null, // goals already told today, see notices.js
  focus: focus.clean(), // focus blocks, see focus.js
  // Only used with the account. since: first day fully counted in tempos.json; seed: tells a restored backup from another PC;
  // guests: programs of the account that are not on this PC; far: chart colors of programs from other PCs.
  since: '', seed: '', guests: [], far: {},
  open: {}, // games open now or a while ago, see open.js
  apps: [], ...Object.fromEntries(ALL_BOXES.map((b) => [b, {}])),
});
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

function load(file, now = new Date()) {
  const base = DEFAULTS();
  for (const f of [file, file + '.bak']) {
    try {
      const j = obj(JSON.parse(fs.readFileSync(f, 'utf8')));
      const data = { ...base, idleSince: typeof j.idleSince === 'string' ? j.idleSince : '', config: { ...base.config, ...j.config, keys: { ...base.config.keys, ...(j.config || {}).keys } }, apps: Array.isArray(j.apps) ? j.apps.filter((a) => a && typeof (a.path || a.id) === 'string') : [] };
      data.hit = j.hit && typeof j.hit.day === 'string' && Array.isArray(j.hit.keys) ? { day: j.hit.day, keys: j.hit.keys.filter((k) => typeof k === 'string').slice(0, 500) } : null;
      data.focus = focus.clean(j.focus); if (!isAfter(data.config.restAfter)) data.config.restAfter = 0;
      if (!isGoal(data.config.goal)) data.config.goal = 0; for (const a of data.apps) { if (a.auto !== true) delete a.auto; if (!isKind(a.kind)) delete a.kind; }
      if (typeof data.config.auto !== 'boolean') data.config.auto = data.apps.length ? null : true; // nothing on the list: nothing to ask
      data.skip = Array.isArray(j.skip) ? j.skip.filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string').slice(0, 500) : [];
      for (const a of data.apps) { if (!isGoal(a.goal) || !a.goal) delete a.goal; if (!isGoal(a.limit) || !a.limit) delete a.limit; } // limit: daily limit of a game, same values as a goal
      data.since = /^\d{4}-\d\d-\d\d$/.test(j.since) ? j.since : ''; data.seed = typeof j.seed === 'string' ? j.seed : '';
      data.guests = Array.isArray(j.guests) ? j.guests.filter((a) => a && typeof a.path === 'string' && typeof a.name === 'string') : []; data.far = obj(j.far);
      for (const [id, x] of Object.entries(obj(j.open))) if (x && x.born > 0 && x.to > 0 && x.to < now.getTime() + 864e5) data.open[id] = { born: x.born, to: x.to };
      for (const b of ALL_BOXES) for (const [k, cell] of Object.entries(obj(j[b]))) data[b][k] = obj(cell);
      if (!(j.v >= 2)) {
        // File from before the summary: back it up once. Old time was active only, so it stays and idle starts today.
        try { fs.copyFileSync(f, file + '.antes-resumo', fs.constants.COPYFILE_EXCL); } catch { /* already there, or not writable */ }
        if (data.apps.length) data.idleSince = dayKey(now);
      }
      remap(data); paint(data);
      return data;
    } catch { /* try the backup; without one, start empty */ }
  }
  base.config.auto = true;
  return base;
}

function save(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  try { if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak'); } catch { /* the backup is optional */ }
  fs.renameSync(tmp, file);
}

module.exports = { DEFAULTS, load, save };
