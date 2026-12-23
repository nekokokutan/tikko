// Tikko with the 7ZONE account: settings copy, plus times added up across PCs.
// Programs Tikko found by itself (auto) go too, unless the person turned that off (config.sendFound). The timeline never does.
// tikko.json keeps counting this PC as always. The book (tempos.json) starts at the first sign-in and is what the UI shows while signed in.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { ligarApp, newer } = require('./cliente/app');
const { createTimes, portable } = require('./cliente/tempos');
const clock = require('../core/clock'), { isGoal } = require('../core/notices'), { isKind } = require('../core/kinds');
const URL_CONTA = 'https://play.7zone.com.br/conta', FORMAT = 1, EVERY = 10 * 60e3;
const TRAVELS = ['lang', 'bar', 'barCorner', 'barSize', 'barOpacity', 'hideFullscreen', 'idleLimit', 'autoUpdate', 'goal', 'goalOf', 'backNote', 'auto', 'sendFound', 'keys']; // the rest belongs to this PC: start with Windows, bar position and monitor, paused, skipped version, notices already seen
const OK = {
  lang: (v) => ['pt', 'en'].includes(v), bar: (v) => typeof v === 'boolean', barCorner: (v) => ['tl', 'tr', 'bl', 'br', 'free'].includes(v), barSize: (v) => ['s', 'm', 'l'].includes(v), barOpacity: (v) => Number.isInteger(v) && v >= 30 && v <= 100,
  hideFullscreen: (v) => typeof v === 'boolean', idleLimit: (v) => [0, 15, 60, 300].includes(v), autoUpdate: (v) => typeof v === 'boolean', goal: isGoal, goalOf: (v) => ['all', 'work'].includes(v), auto: (v) => typeof v === 'boolean', sendFound: (v) => typeof v === 'boolean', backNote: (v) => typeof v === 'boolean', keys: (v) => v && ['pause', 'bar'].every((k) => typeof v[k] === 'string' && v[k].length < 40),
};
const color = (n) => Number.isInteger(n) && n >= 0 && n < clock.COLORS;
const listed = (d) => d.apps.filter((a) => !a.auto), goes = (d) => (a) => !a.auto || d.config.sendFound !== false;
const item = (a) => ({ path: a.path, name: a.name, ...(color(a.color) ? { color: a.color } : {}), ...(a.goal && isGoal(a.goal) ? { goal: a.goal } : {}), ...(isKind(a.kind) ? { kind: a.kind } : {}) });
const valid = (a) => a && typeof a.path === 'string' && /^[a-z]:\\.+\.exe$/i.test(a.path) && a.path.length < 400 && typeof a.name === 'string' && a.name.trim();

function ligar({ app, win, saved, data, defaults, lang, save, changed, push, log, test, exists = fs.existsSync }) {
  const file = path.join(app.getPath('userData'), 'tempos.json');
  let times = null, state = 'out', shown = null, dirty = false, loop = null;
  const pick = (c) => Object.fromEntries(TRAVELS.map((k) => [k, k === 'keys' ? { pause: c.keys.pause, bar: c.keys.bar } : c[k]]));
  const same = (a, b) => clock.idOf(a.path) === clock.idOf(b.path) || portable(clock.idOf(a.path)) === portable(clock.idOf(b.path));

  // guests: programs of the account's list that are not on this PC. Kept so this PC never erases them from the copy.
  const read = () => ({ format: FORMAT, version: app.getVersion(), config: pick(data().config), apps: [...listed(data()), ...data().guests].map(item).sort((a, b) => (a.path < b.path ? -1 : 1)), skip: data().config.sendFound === false ? [] : data().skip.map((x) => ({ id: x.id, name: x.name })) });
  const empty = () => { const a = pick(data().config), b = pick(defaults().config); return !listed(data()).length && TRAVELS.every((k) => k === 'lang' || (k === 'auto' && a.auto !== false) || JSON.stringify(a[k]) === JSON.stringify(b[k])); };
  function apply(d) {
    const me = data(), c = me.config, sentWas = c.sendFound !== false; for (const k of TRAVELS) if (OK[k](d.config?.[k])) c[k] = k === 'keys' ? { pause: d.config.keys.pause, bar: d.config.keys.bar } : d.config[k];
    const list = (Array.isArray(d.apps) ? d.apps : []).filter(valid).slice(0, 200), blank = !listed(me).length; me.guests = [];
    // Stopped programs come along only to a PC that has none yet: after a format they must not start being counted again.
    if (blank && !me.skip.length && Array.isArray(d.skip)) me.skip = d.skip.filter((x) => x && typeof x.id === 'string' && x.id.length < 400 && typeof x.name === 'string').slice(0, 500).map((x) => ({ id: x.id, name: x.name.slice(0, 60) }));
    for (const x of list) {
      let a = me.apps.find((y) => !y.auto && same(x, y));
      if (!a && blank && (a = me.apps.find((y) => y.auto && same(x, y)))) adopt(a); // it was already being counted here by itself
      if (!a && blank && exists(x.path)) a = clock.add(me, x.path, x.name); // only an empty list is filled; a list that already exists is never added to or cut
      if (!a) { me.guests.push(item(x)); continue; }
      a.name = x.name.trim().slice(0, 60); clock.recolor(me, a.id, x.color); if (x.goal && isGoal(x.goal)) a.goal = x.goal; else delete a.goal; if (isKind(x.kind)) a.kind = x.kind; if (times) times.rename(a.id, a.name);
    }
    if (sentWas !== (c.sendFound !== false)) found(!sentWas); // turned on or off on another PC: the same has to happen here, or the times would count twice
    save(); rebuild(); changed();
  }

  // ---------------------------------------------------------------- times
  const tomorrow = () => { const n = new Date(); return clock.dayKey(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1)); };
  function openBook() {
    if (times) return; const d = data(), first = !d.since;
    if (!d.seed) { d.seed = crypto.randomBytes(12).toString('hex'); save(); }
    const t = createTimes({ file, docs: a.client.docs }), sent = d.apps.filter(goes(d)), own = new Set(sent.map((x) => x.id)), old = Object.fromEntries(clock.BOXES.map((b) => [b, Object.fromEntries(Object.entries(d[b]).map(([k, c]) => [k, Object.fromEntries(Object.entries(c).filter(([id]) => own.has(id)))]))]));
    t.importOld({ ...d, ...old, apps: sent }); t.save(); // everything counted so far goes in once
    times = t; if (first) { d.since = tomorrow(); save(); }
  }
  // Signed out: only this PC's own times. In any other state (expired, no connection), the last known total stays.
  function rebuild() {
    if (!times || state === 'out') { shown = null; return; }
    const d = data(), v = times.view(d.apps); v.config = d.config; v.idleSince = d.idleSince;
    const away = v.apps.filter((x) => x.elsewhere); for (const x of away) Object.assign(x, d.far[x.id]);
    for (const x of v.apps) if (!x.elsewhere && !goes(d)(x)) for (const b of clock.BOXES) for (const [k, c] of Object.entries(d[b])) if (c[x.id]) { (v[b][k] ||= {})[x.id] = (v[b][k][x.id] || 0) + c[x.id]; x[b === 'days' || b === 'months' ? 'total' : 'idle'] += c[x.id]; } // kept only here, on top of what other PCs may have
    clock.paint(v); for (const x of away) d.far[x.id] = { slot: x.slot, ...(color(x.color) ? { color: x.color } : {}) };
    shown = v;
  }
  // A program found by itself that the person now put on the list: its past times go into the book once.
  function adopt(x) { const was = goes(data())(x); delete x.auto; if (!was) enter(x); }
  function enter(x) {
    if (!times) return; const id = times.track(x.id, x.name), D = data();
    for (const [b, i] of [['days', 0], ['idleDays', 1], ['months', 0], ['idleMonths', 1]]) for (const [k, c] of Object.entries(D[b])) if (c[x.id]) { const cell = ((((times.book.months[k.slice(0, 7)] ||= {})[times.run] ||= {})[k.slice(8) || '00'] ||= {})[id] ||= [0, 0, 0, 0]); cell[i] += c[x.id]; }
    dirty = true;
  }
  function found(on) { if (!times) return; for (const x of data().apps) if (x.auto) { if (on) enter(x); else { times.remove(x.id); if (saved) saved.drop(x.id); } } dirty = true; rebuild(); sync(); }
  const auto = (id) => { const x = data().apps.find((y) => y.id === id); return !!x && !goes(data())(x); }; // kept only on this PC
  const mayGo = () => { const set = new Set(data().apps.filter(goes(data())).map((x) => saved.keyOf(x.id))); return (k) => set.has(k); };
  async function sync() {
    if (!times || state !== 'in') return; let r; try { r = await times.sync(); } catch (e) { r = { error: e.message }; }
    if (r.error && r.error !== 'net') log('Tempos na conta:', r.error);
    if (saved && state === 'in') { try { const i = await saved.sync(a.client.docs, { include: mayGo() }); if (i.error && i.error !== 'net') log('Ícones na conta:', i.error); } catch (e) { log('Ícones na conta:', e.stack || String(e)); } }
    rebuild(); push();
  }
  function onState(s) {
    state = s.state;
    try { if (state === 'in' || (data().since && state !== 'out')) openBook(); } catch (e) { log('Tempos na conta:', e.stack || String(e)); }
    rebuild(); push(); if (state === 'in') sync();
  }
  const a = ligarApp({ id: 'tikko', url: URL_CONTA, win, lang, letras: require('./letras.json'), koffi: require('koffi'), read, apply, empty, check: (d) => (newer(d?.format, FORMAT) || newer(d?.version, app.getVersion()) ? 'update' : ''), log, onState, test });
  if (!a) return null;
  return {
    client: a.client, sync, told: a.told, shown: () => shown, away: () => (shown ? shown.apps.filter((x) => x.elsewhere) : []),
    start() { if (data().since) { try { openBook(); } catch (e) { log('Tempos na conta:', e.stack || String(e)); } } a.start(); loop = setInterval(sync, EVERY); loop.unref?.(); },
    // One more second of a listed program. Counts in the book even while signed out, so the time is there when the person signs in again.
    count(r, args) { if (!times) return; const x = data().apps.find((y) => y.id === r.counted); if (!x || goes(data())(x)) { times.count(r.counted, r.why === 'idle', args.secs || 1, x ? x.name : ''); dirty = true; } if (shown) clock.tick(shown, args); },
    saved() { if (times && dirty) { times.save(); dirty = false; } a.saved(); },
    list() { rebuild(); },
    // The person turned on or off "programs found by themselves": in goes everything counted so far, out goes everything of theirs.
    found, // the list, a name or a color changed here
    adopt(a) { adopt(a); rebuild(); },
    rename(id, name) { if (times && !auto(id)) { times.rename(id, name); dirty = true; } rebuild(); },
    reset(id) { if (times && !auto(id)) { times.reset(id); dirty = true; } rebuild(); if (times) sync(); },
    remove(id, own = !auto(id)) { if (times && own) { times.remove(id); dirty = true; } rebuild(); if (times) sync(); },
    recolor(id, n) { const x = shown && shown.apps.find((y) => y.id === id && y.elsewhere); if (!x) return false; const f = data().far[id] ||= {}; if (color(n)) f.color = n; else delete f.color; rebuild(); return true; },
    signed: () => state !== 'out',
    // On the way out: gives the last send up to 3 s. Whatever is left is on disk and goes up next time.
    async bye() { clearInterval(loop); if (!times || state !== 'in') return; times.save(); dirty = false; const all = async () => { await times.sync(); if (saved) await saved.sync(a.client.docs, { include: mayGo() }); }; await Promise.race([all().catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))]); },
  };
}
module.exports = { ligar };
