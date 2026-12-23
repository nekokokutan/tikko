// A small real .xlsx: a zip with the few XML parts a spreadsheet needs. No dependency.
// sheets: [{ name, widths: [n], head: rows kept in sight, rows: [[cell]] }]; cell: null | { v: text or number, s: style name, f: formula }
const zlib = require('zlib');
const xml = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006';

function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of files) {
    const n = Buffer.from(name), raw = Buffer.from(text, 'utf8'), body = zlib.deflateRawSync(raw), h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x0800, 2); h.writeUInt16LE(8, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(0x21, 8); h.writeUInt32LE(zlib.crc32(raw), 10); h.writeUInt32LE(body.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(n.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), h, n, body]), tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10);
    dir.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h, tail, n])); parts.push(local); at += local.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(22); end.write('PK\x05\x06', 'latin1'); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, end]);
}

// name: [font, fill, border, number format, alignment]
const STYLES = { text: [0, 0, 0, 0, ''], title: [2, 0, 0, 0, ''], soft: [3, 0, 0, 0, ''], head: [1, 2, 0, 0, ''], headN: [1, 2, 0, 0, 'right'], hours: [0, 0, 0, 164, ''], money: [0, 0, 0, 165, ''], date: [0, 0, 0, 14, 'left'], sum: [1, 0, 1, 0, ''], sumHours: [1, 0, 1, 164, ''], sumMoney: [1, 0, 1, 165, ''] }, ORDER = Object.keys(STYLES);
const styles = (money) => `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="2"><numFmt numFmtId="164" formatCode="[h]:mm"/><numFmt numFmtId="165" formatCode="${xml(money)}"/></numFmts>` +
  '<fonts count="4"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="16"/><name val="Calibri"/><family val="2"/></font><font><sz val="11"/><color rgb="FF6B6B70"/><name val="Calibri"/><family val="2"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6F5F1"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top style="thin"><color rgb="FF9A9AA0"/></top><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  `<cellXfs count="${ORDER.length}">${ORDER.map((k) => { const [f, fill, b, n, al] = STYLES[k]; return `<xf numFmtId="${n}" fontId="${f}" fillId="${fill}" borderId="${b}" xfId="0"${n ? ' applyNumberFormat="1"' : ''}${f ? ' applyFont="1"' : ''}${fill ? ' applyFill="1"' : ''}${b ? ' applyBorder="1"' : ''}${al ? ` applyAlignment="1"><alignment horizontal="${al}"/></xf>` : '/>'}`; }).join('')}</cellXfs>` +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

function sheet({ rows, widths, head = 0 }, first) {
  const wide = Math.max(1, ...rows.map((r) => r.length)), cell = (c, r, i) => { if (!c) return ''; const at = `r="${String.fromCharCode(65 + i)}${r + 1}" s="${Math.max(0, ORDER.indexOf(c.s))}"`, f = c.f ? `<f>${xml(c.f)}</f>` : ''; return typeof c.v === 'number' ? `<c ${at}>${f}<v>${c.v}</v></c>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xml(c.v)}</t></is></c>`; };
  return `${HEAD}<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${String.fromCharCode(64 + wide)}${Math.max(1, rows.length)}"/><sheetViews><sheetView showGridLines="0"${first ? ' tabSelected="1"' : ''} workbookViewId="0">${head ? `<pane ySplit="${head}" topLeftCell="A${head + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${head + 1}" sqref="A${head + 1}"/>` : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, y) => (r.length ? `<row r="${y + 1}">${r.map((c, i) => cell(c, y, i)).join('')}</row>` : '')).join('')}</sheetData><pageMargins left="0.6" right="0.6" top="0.7" bottom="0.7" header="0.3" footer="0.3"/><pageSetup paperSize="9" fitToHeight="0"/></worksheet>`;
}
function build(sheets, money = '#,##0.00') {
  const rel = (list) => `${HEAD}<Relationships xmlns="${PKG}/relationships">${list.map(([t, to], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${t}" Target="${to}"/>`).join('')}</Relationships>`, CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${CT}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', rel([['officeDocument', 'xl/workbook.xml']])],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', rel([...sheets.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`]), ['styles', 'styles.xml']])],
    ['xl/styles.xml', styles(money)], ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s, !i)]),
  ]);
}
// Days since 1899-12-30, the way a spreadsheet keeps a date.
const serial = (k) => { const [y, m, d] = k.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5); };
module.exports = { build, serial };
