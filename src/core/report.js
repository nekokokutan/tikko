// The report a client receives: a page to print (PDF) and a spreadsheet, both from the same numbers (projects.js, report).
// Only active time, the names inside this client or project, and the values if wanted. Nothing else about the PC.
const { build, serial } = require('./xlsx'), { MONEY } = require('./projects');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const WORDS = {
  pt: { title: 'Relatório de horas', by: 'Emitido por', on: 'Emitido em', period: 'Período', client: 'Cliente', hours: 'Horas trabalhadas', value: 'Valor', rate: 'Valor da hora', project: 'Projeto', projects: 'Por projeto', day: 'Dia', days: 'Por dia', month: 'Mês', months: 'Por mês', total: 'Total', to: 'a', note: 'As horas são o tempo de uso ativo dos programas, sem as pausas.', sum: 'Resumo', file: 'Relatório', page: 'Página' },
  en: { title: 'Hours report', by: 'Issued by', on: 'Issued on', period: 'Period', client: 'Client', hours: 'Hours worked', value: 'Amount', rate: 'Hourly rate', project: 'Project', projects: 'By project', day: 'Day', days: 'By day', month: 'Month', months: 'By month', total: 'Total', to: 'to', note: 'Hours are the time the programs were in active use, without breaks.', sum: 'Summary', file: 'Report', page: 'Page' },
};
const loc = (en) => (en ? 'en-US' : 'pt-BR'), dateOf = (k) => { const [y, m = 1, d = 1] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const day = (k, en, o = { day: en ? 'numeric' : '2-digit', month: en ? 'short' : '2-digit', year: 'numeric' }) => dateOf(k).toLocaleDateString(loc(en), o).replace(/\.(?=[ ,]|$)/g, ''), up = (s) => s[0].toUpperCase() + s.slice(1);
const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min` : `${m}min`), cash = (n, cur, en) => n.toLocaleString(loc(en), { style: 'currency', currency: cur });
const FORMAT = { BRL: '"R$" #,##0.00', USD: '"US$" #,##0.00', EUR: '"€" #,##0.00', GBP: '"£" #,##0.00', JPY: '"¥" #,##0' };
const COLORS = ['#00a888', '#e76624', '#338ced', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'], tone = (c) => COLORS[c] || '#a5a4a9';
// The period as asked for; for "everything", from the first to the last day with time.
const span = (r, o) => { const a = o.from || r.first, b = o.to || r.last, end = b.length === 7 ? b + '-28' : b, m = { month: 'long', year: 'numeric' }; if (!a) return ''; const x = day(a, o.en, a.length === 7 ? m : undefined), y = day(end, o.en, b.length === 7 ? m : undefined); return x === y ? x : `${x} ${WORDS[o.en ? 'en' : 'pt'].to} ${y}`; };
const fileName = (r, o) => `${WORDS[o.en ? 'en' : 'pt'].file} - ${r.title}`.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).replace(/[. ]+$/, '') + (o.from || r.first ? ` - ${o.from || r.first}${WORDS[o.en ? 'en' : 'pt'].to === 'a' ? ' a ' : ' to '}${o.to || r.last}` : '');

// Up to two months it goes day by day; longer than that, month by month, to stay a report and not a list.
function steps(r) {
  const byMonth = r.days.length > 0 && (r.days.some((d) => d.date.length === 7) || (dateOf(r.last) - dateOf(r.first)) / 864e5 > 62); if (!byMonth) return { byMonth, list: r.days };
  const m = new Map(); for (const d of r.days) { const k = d.date.slice(0, 7), x = m.get(k) || { date: k, by: {}, mins: 0 }; m.set(k, x); x.mins += d.mins; for (const [id, n] of Object.entries(d.by)) x.by[id] = (x.by[id] || 0) + n; } return { byMonth, list: [...m.values()] };
}
// Every day (or month) between the first and the last, so that the empty ones are seen as empty.
function columns(list, byMonth) {
  const have = new Map(list.map((d) => [d.date, d])), out = [], end = dateOf(list[list.length - 1].date), key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}${byMonth ? '' : `-${String(d.getDate()).padStart(2, '0')}`}`;
  for (let d = dateOf(list[0].date); d <= end; d = byMonth ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) out.push(have.get(key(d)) || { date: key(d), by: {}, mins: 0 }); return out;
}

// o: { en, values, issuer, from, to, today }
function page(r, o) {
  const W = WORDS[o.en ? 'en' : 'pt'], money = (n) => esc(cash(n, r.currency, o.en)), { byMonth, list } = steps(r), names = new Map(r.lines.map((l) => [l.id, l.name])), cols = list.length > 1 ? columns(list, byMonth) : [], top = Math.max(1, ...cols.map((c) => c.mins)), H = 110, every = Math.ceil(cols.length / 16);
  const label = (k) => (byMonth ? day(k, o.en, { month: 'short', year: '2-digit' }).replace(' de ', '/') : day(k, o.en, { day: 'numeric', month: 'numeric' })), long = (k) => (byMonth ? up(day(k, o.en, { month: 'long', year: 'numeric' })) : up(day(k, o.en, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })));
  const piece = (c) => { const m = new Map(); for (const l of r.lines) if (c.by[l.id]) m.set(l.color, (m.get(l.color) || 0) + c.by[l.id]); return [...m]; }; // past eight colors, the smaller ones share the gray
  const chart = cols.length < 2 || cols.length > 70 ? '' : `<h2>${byMonth ? W.months : W.days}</h2><div class="chart" style="gap:${cols.length > 31 ? 2 : cols.length > 14 ? 4 : 10}px">${cols.map((c, i) => `<div class="col"><div class="bar">${c.mins && cols.length <= 14 ? `<b>${hm(c.mins)}</b>` : ''}${piece(c).reverse().map(([color, n]) => `<i style="height:${Math.max(1, (n / top) * H).toFixed(1)}px;background:${tone(color)}"></i>`).join('')}</div><small>${i % every ? '' : label(c.date)}</small></div>`).join('')}</div>`;
  const same = o.values && new Set(r.lines.map((l) => l.rate)).size === 1;
  return `<!DOCTYPE html><html lang="${o.en ? 'en' : 'pt-BR'}"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${esc(`${W.title} - ${r.title}`)}</title><style>
@page { size: A4; margin: 16mm 16mm 18mm; } * { box-sizing: border-box; margin: 0; } body { font: 400 10.5pt/15pt "Segoe UI", system-ui, sans-serif; color: #1d1d1f; background: #fff; font-variant-numeric: tabular-nums; }
header { display: flex; justify-content: space-between; gap: 24px; align-items: flex-end; padding-bottom: 14px; border-bottom: 2px solid #00a888; } h1 { font-size: 21pt; line-height: 26pt; font-weight: 600; letter-spacing: -.01em; overflow-wrap: anywhere; } header small { display: block; color: #6b6b70; font-size: 9.5pt; } header .who { text-align: right; flex: none; max-width: 45%; overflow-wrap: anywhere; }
.big { display: flex; gap: 12px; margin: 18px 0 4px; } .big div { flex: 1; background: #f4f6f6; border-radius: 10px; padding: 12px 16px; } .big small { display: block; color: #6b6b70; font-size: 9.5pt; } .big b { font-size: 18pt; line-height: 25pt; font-weight: 600; white-space: nowrap; }
h2 { font-size: 11.5pt; font-weight: 600; margin: 22px 0 8px; break-after: avoid; } table { width: 100%; border-collapse: collapse; } th { text-align: left; font-weight: 400; font-size: 9pt; color: #6b6b70; padding: 0 8px 5px; border-bottom: 1px solid #d5d7d9; } td { padding: 6px 8px; border-bottom: 1px solid #ececee; vertical-align: top; overflow-wrap: anywhere; } tr { break-inside: avoid; } .n { text-align: right; white-space: nowrap; } th:first-child, td:first-child { padding-left: 0; } th:last-child, td:last-child { padding-right: 0; } .sum td { font-weight: 600; border: 0; border-top: 1.5px solid #1d1d1f; } td i { display: inline-block; width: 9px; height: 9px; border-radius: 3px; margin-right: 8px; } .when { white-space: nowrap; width: 1%; padding-right: 18px; } .what { color: #515156; }
.chart { display: flex; align-items: flex-end; break-inside: avoid; } .col { flex: 1 1 0; min-width: 0; text-align: center; } .bar { height: ${H + 20}px; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 1px; } .bar i { width: 100%; max-width: 34px; flex: none; } .bar b { font-weight: 400; font-size: 7.5pt; line-height: 11pt; white-space: nowrap; } .bar i:first-of-type { border-radius: 5px 5px 0 0; } .col small { display: block; height: 14px; margin: 4px -12px 0; font-size: 7.5pt; line-height: 11pt; color: #6b6b70; white-space: nowrap; }
.note { margin-top: 18px; font-size: 9pt; color: #6b6b70; }</style></head><body>
<header><div><small>${W.title}</small><h1>${esc(r.title)}</h1><small>${r.client ? `${W.client}: ${esc(r.client)} · ` : ''}${esc(span(r, o))}</small></div><div class="who">${o.issuer ? `<small>${W.by}</small><b>${esc(o.issuer)}</b>` : ''}<small>${W.on} ${esc(day(o.today, o.en))}</small></div></header>
<div class="big"><div><small>${W.hours}</small><b>${hm(r.mins)}</b></div>${o.values ? `${same ? `<div><small>${W.rate}</small><b>${money(r.lines[0].rate)}</b></div>` : ''}<div><small>${W.value}</small><b>${money(r.value)}</b></div>` : ''}</div>
<h2>${W.projects}</h2><table><thead><tr><th>${W.project}</th><th class="n">${W.hours}</th>${o.values ? `<th class="n">${W.rate}</th><th class="n">${W.value}</th>` : ''}</tr></thead><tbody>${r.lines.map((l) => `<tr><td><i style="background:${tone(l.color)}"></i>${esc(l.name)}</td><td class="n">${hm(l.mins)}</td>${o.values ? `<td class="n">${money(l.rate)}</td><td class="n">${money(l.value)}</td>` : ''}</tr>`).join('')}<tr class="sum"><td>${W.total}</td><td class="n">${hm(r.mins)}</td>${o.values ? `<td></td><td class="n">${money(r.value)}</td>` : ''}</tr></tbody></table>
${chart || `<h2>${byMonth ? W.months : W.days}</h2>`}<table${chart ? ' style="margin-top:16px"' : ''}><thead><tr><th>${byMonth ? W.month : W.day}</th><th>${W.project}</th><th class="n">${W.hours}</th></tr></thead><tbody>${list.map((d) => `<tr><td class="when">${esc(long(d.date))}</td><td class="what">${r.lines.filter((l) => d.by[l.id]).map((l) => `${esc(names.get(l.id))}${r.lines.length > 1 ? ` (${hm(d.by[l.id])})` : ''}`).join(', ')}</td><td class="n">${hm(d.mins)}</td></tr>`).join('')}</tbody></table>
<p class="note">${W.note}</p></body></html>`;
}
const footer = (en) => `<div style="width:100%;font:8px 'Segoe UI',sans-serif;color:#8a8a8f;text-align:right;padding:0 16mm">${WORDS[en ? 'en' : 'pt'].page} <span class="pageNumber"></span> / <span class="totalPages"></span></div>`;

// Hours are real times ([h]:mm) and totals are formulas, so everything can be added up or changed.
function book(r, o) {
  const W = WORDS[o.en ? 'en' : 'pt'], c = (v, s = 'text', f = '') => ({ v, s, f }), h = (m) => m / 1440, v = o.values, digits = MONEY[r.currency] ?? 2;
  const top = [[c(W.title, 'title')], [c(r.client ? `${W.client}: ${r.client} · ${r.title}` : r.title)], [c(`${W.period}: ${span(r, o)}`, 'soft')], [c(`${o.issuer ? `${W.by} ${o.issuer} · ` : ''}${W.on} ${day(o.today, o.en)}`, 'soft')], []];
  const a = top.length + 2, z = a + r.lines.length - 1; // first and last line of projects
  const rows = [...top, [c(W.project, 'head'), c(W.hours, 'headN'), ...(v ? [c(W.rate, 'headN'), c(W.value, 'headN')] : [])], ...r.lines.map((l, i) => [c(l.name), c(h(l.mins), 'hours'), ...(v ? [c(l.rate, 'money'), c(l.value, 'money', `ROUND(B${a + i}*24*C${a + i},${digits})`)] : [])]),
    [c(W.total, 'sum'), c(h(r.mins), 'sumHours', `SUM(B${a}:B${z})`), ...(v ? [c('', 'sum'), c(r.value, 'sumMoney', `SUM(D${a}:D${z})`)] : [])]];
  const each = r.days.flatMap((d) => r.lines.filter((l) => d.by[l.id]).map((l) => [d.date.length === 7 ? c(up(day(d.date, o.en, { month: 'long', year: 'numeric' }))) : c(serial(d.date), 'date'), c(l.name), c(h(d.by[l.id]), 'hours')]));
  return build([{ name: W.sum, widths: v ? [44, 20, 16, 16] : [44, 20], rows }, { name: W.days, widths: [18, 44, 20], head: 1, rows: [[c(W.day, 'head'), c(W.project, 'head'), c(W.hours, 'headN')], ...each, [c(W.total, 'sum'), c('', 'sum'), c(h(r.mins), 'sumHours', `SUM(C2:C${each.length + 1})`)]] }], FORMAT[r.currency]);
}
module.exports = { page, footer, book, fileName, span, cash, hm };
