// Time per project, joined to the app: reads the title of the window in front, answers the UI and saves the reports.
// Off until the person says yes. While it is off, no title is ever read.
const { BrowserWindow, app, dialog, shell } = require('electron'), path = require('path'), fs = require('fs');
const { createProjects, readMoney, isMoney } = require('./core/projects'), { createReader, editorOf, editorName } = require('./core/titles'), report = require('./core/report'), track = require('./core/track'), clock = require('./core/clock');
const ASK = 30 * 60; // seconds of use of these programs before asking, once, if projects should be counted too

module.exports = function projects({ file, data, win, push, log, L, fail }) {
  const p = createProjects({ file }), read = createReader({ titles: (pid) => track.titles(pid) }); let active = '', saved = '';
  const en = () => data().config.lang === 'en', cur = () => p.d.currency || (en() ? 'USD' : 'BRL'), editors = () => data().apps.filter((a) => editorOf(a.path));
  const money = (t) => { const n = readMoney(t); if (Number.isNaN(n)) throw fail('Digite só o valor, como 80 ou 80,50.', 'Type just the amount, like 80 or 80.50.'); return n; };
  const io = { // the self-test puts its own answers here
    where: async (name, ext) => { const r = await dialog.showSaveDialog(win(), { title: L('Salvar relatório', 'Save report'), defaultPath: path.join(saved ? path.dirname(saved) : app.getPath('documents'), `${name}.${ext}`), filters: [{ name: ext === 'pdf' ? 'PDF' : L('Planilha do Excel', 'Excel spreadsheet'), extensions: [ext] }] }); return r.canceled ? '' : r.filePath; },
    show: (f) => shell.showItemInFolder(f),
  };
  async function pdf(html) {
    const w = new BrowserWindow({ show: false, width: 800, height: 1100, webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false } });
    try { await w.loadURL('data:text/html;charset=utf-8;base64,' + Buffer.from(html).toString('base64')); return await w.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: report.footer(en()) }); } finally { w.destroy(); }
  }
  const who = (x) => { const [k, id] = String(x || '').split(':'); return k === 'c' ? { client: id } : { project: id }; }, isDay = (x) => /^\d{4}-\d\d-\d\d$/.test(x || ''), range = ({ from, to }) => ({ from: isDay(from) ? from : '', to: isDay(to) ? to : '' });
  const made = (o) => { const r = range(o); return p.report(data(), { ...who(o.who), from: r.from || undefined, to: r.to || undefined }, cur()); };
  const done = async () => { p.save(); await push(); };

  const actions = {
    projSet: async ({ on, asked, rate, currency, issuer }) => { const n = rate === undefined ? undefined : money(rate) ?? 0; p.set({ on, asked, rate: n, currency: isMoney(currency) ? currency : undefined, issuer }); if (on !== undefined) active = ''; await done(); },
    projSum: ({ kind, at }) => { const r = p.summary(data(), String(kind), String(at || ''), new Date(), cur()); return { ...r, currency: cur() }; },
    projEdit: async ({ id, name, client, newClient, rate, value }) => { const c = newClient === undefined ? client : p.addClient(newClient); if (newClient !== undefined && !c) throw fail('Digite o nome do cliente.', 'Type the client name.'); p.edit(id, { name, client: c, rate: rate === undefined ? undefined : money(rate), color: value }); await done(); },
    projNear: async ({ id }) => { p.edit(id, { near: '' }); await done(); },
    projMerge: async ({ id, into }) => { p.merge(id, into); if (active === id) active = into; await done(); },
    projDrop: async ({ id }) => { p.drop(id); await done(); },
    projSkip: async ({ id }) => { p.skip(id); await done(); },
    projUnskip: async ({ name }) => { p.unskip(name); await done(); },
    projClient: async ({ id, name, rate }) => { if (!id) { if (!p.addClient(name)) throw fail('Digite o nome do cliente.', 'Type the client name.'); } else p.editClient(id, { name, rate: rate === undefined ? undefined : money(rate) }); await done(); },
    projClientDrop: async ({ id }) => { p.dropClient(id); await done(); },
    projApp: async ({ prog, client, value }) => { if (!data().apps.some((a) => a.id === prog)) return; p.setApp(prog, client, value); await done(); },
    projWipe: async () => { p.wipe(); active = ''; await push(); },
    projPreview: (o) => { const r = made(o); return { mins: r.mins, value: r.value, currency: r.currency, lines: r.lines.length }; },
    projReport: async (o) => {
      const r = made(o), opt = { en: en(), values: o.values === true, issuer: String(o.issuer || '').trim().slice(0, 80), ...range(o), today: clock.dayKey() }, ext = o.format === 'xlsx' ? 'xlsx' : 'pdf';
      if (!r.mins) throw fail('Nada contado nesse período.', 'Nothing counted in that period.'); if (opt.issuer !== p.d.issuer) { p.set({ issuer: opt.issuer }); p.save(); }
      const to = await io.where(report.fileName(r, opt), ext); if (!to) return null; const body = ext === 'xlsx' ? report.book(r, opt) : await pdf(report.page(r, opt));
      try { await fs.promises.writeFile(to, body); } catch (e) { log('relatório:', e.code); throw fail(e.code === 'EBUSY' || e.code === 'EPERM' ? 'Esse arquivo está aberto em outro programa. Feche ou escolha outro nome.' : 'Não consegui salvar nessa pasta. Escolha outra.', e.code === 'EBUSY' || e.code === 'EPERM' ? 'That file is open in another program. Close it or pick another name.' : 'Could not save in that folder. Pick another one.'); }
      saved = to; return path.basename(to);
    },
    projShow: () => { if (saved) io.show(saved); },
  };
  return {
    p, io, actions, save: p.save, sweep: () => p.sweep(),
    // Called on every beat with what the clock has just counted, so active and idle follow the same rule. Returns true when the project changed.
    beat({ path: exe, pid, secs, now, r }) {
      const was = active, ed = p.on && secs && r.counted ? editorOf(exe) : ''; if (!secs) return false; const f = ed ? read(ed, pid) : null;
      active = f ? p.count(f, { ed, prog: r.counted, idle: r.why === 'idle', secs, now }) : ''; return was !== active;
    },
    state() {
      const d = p.d, used = editors().reduce((s, a) => s + (a.total || 0), 0);
      return { on: d.on, offer: !d.on && !d.asked && used >= ASK, ready: data().config.auto === true || editors().length > 0, any: d.projects.length + d.clients.length + d.skip.length > 0, active, rate: d.rate, currency: cur(), issuer: d.issuer,
        clients: d.clients.map((c) => ({ id: c.id, name: c.name, rate: c.rate, apps: c.apps.map((a) => a.id) })), projects: d.projects.map((x) => ({ id: x.id, name: x.name, ed: editorName(x.ed), client: x.client, rate: x.rate, near: x.near, ownColor: x.color !== undefined, secs: x.total + x.idle })), skip: [...new Set(d.skip.map((x) => x.name))] };
    },
  };
};
