// Which file is open in After Effects, Premiere or Photoshop, from the title of the window alone.
// The file itself is never opened, and nothing here keeps or writes anything.
const EDITORS = [['ae', /\\afterfx( \(beta\))?\.exe$/i, 'After Effects'], ['pr', /\\adobe premiere( pro)?( \(beta\))?\.exe$/i, 'Premiere'], ['ps', /\\photoshop( \(beta\))?\.exe$/i, 'Photoshop']];
const editorOf = (p) => (EDITORS.find(([, re]) => re.test(String(p || ''))) || [''])[0], editorName = (k) => (EDITORS.find(([x]) => x === k) || [])[2] || '';

const EXT = { ae: 'aep|aepx|aet|aetx', pr: 'prproj|prel' };
const NEW = /^(untitled|sem t[ií]tulo|projeto sem t[ií]tulo|sin t[ií]tulo|proyecto sin t[ií]tulo|new project|novo projeto|unbenannt|ohne titel|neues projekt|(projet )?sans titre|(progetto )?senza titolo|nuovo progetto|naamloos|bez nazwy|без (имени|названия)|adsız|無題|名称未設定|未命名|未标题|제목 없음)/i; // never saved
const OWN = /^adobe (after effects|photoshop|premiere( pro)?)( \(beta\))? (cs|cc ?)?\d/i; // the program's own title, with nothing open
const AUTO = /auto-?save|salvamento autom[aá]tico|autoguardado|guardado autom[aá]tico/i;
const INNER = /^(layer|camada|capa \d|smart object|vector smart object|objeto inteligente|objeto inteligente vetorial)\b.*\.(psb|ai|svg)$/i; // contents of a smart object: still the same job

// { name, ext, folder } | 'none' (nothing saved is open) | 'keep' (part of the file already open) | null (a dialog or something else)
function parse(editor, title) {
  const t = String(title || '').replace(/[\u200e\u200f]/g, '').replace(/\s*\*\s*$/, '').trim(); if (!t) return null;
  if (editor === 'ps') {
    const m = /^(.+) @ [\d.,]+\s?%/.exec(t); if (!m) return OWN.test(t) ? 'none' : null;
    const f = m[1].replace(/ \((recovered|recuperad[oa])\)/i, '').replace(/\s*\*$/, '').trim(); if (INNER.test(f)) return 'keep';
    const x = /^(.+)\.([a-z0-9]{2,5})$/i.exec(f); return x && !NEW.test(f) ? { name: x[1], ext: x[2].toLowerCase(), folder: '' } : 'none';
  }
  const m = new RegExp(`((?:[a-z]:|\\\\)\\\\.*\\\\|)([^\\\\]+)\\.(${EXT[editor]})$`, 'i').exec(t);
  if (!m) return OWN.test(t) ? 'none' : null;
  let folder = m[1].replace(/\\$/, ''), name = folder ? m[2] : m[2].replace(/^adobe .*? (\d{2,4}|cs\d(\.\d)?|cc( \d{4})?) - /i, '');
  if (!folder && NEW.test(name)) return 'none';
  // A copy saved by the program itself counts for the project it came from.
  if (AUTO.test(folder.split('\\').pop())) {
    folder = folder.split('\\').slice(0, -1).join('\\');
    name = editor === 'ae' ? name.replace(/[ _-]+(auto-?save|salvamento autom[aá]tico|autoguardado|guardado autom[aá]tico)[ _-]*\d*$/i, '') : name.replace(/(--[0-9a-f-]{8,36})?-\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d$/i, '').replace(/-\d{1,3}$/, '');
  }
  return name.trim() ? { name: name.trim(), ext: m[3].toLowerCase(), folder } : null;
}

const HOLD = 120e3; // how long a box with another title on top still belongs to the file that was open
// titles(pid): [title of the window in front, title of the main window that owns it].
function createReader({ titles, now = () => performance.now() }) {
  let last = null;
  return (editor, pid) => {
    let list = []; try { list = titles(pid) || []; } catch { /* the last one is kept for a while */ }
    const got = list.map((t) => parse(editor, t)), file = got.find((x) => x && x.name), at = now(), mine = last && last.pid === pid && last.editor === editor;
    if (file) { last = { pid, editor, file, at }; return file; }
    if (got.includes('keep') && mine) { last.at = at; return last.file; }
    if (got[got.length - 1] === 'none') { if (mine) last = null; return null; }
    return mine && at - last.at < HOLD ? last.file : null;
  };
}
module.exports = { HOLD, editorOf, editorName, parse, createReader };
