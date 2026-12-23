// The icon of a program read straight from its file. Windows sometimes keeps the blank icon of a file it saw while it was being installed
// and goes on answering with it; then this is used. It only reads the file. Returns { size, pixels (BGRA) } or null when the program has no icon.
let api = null;
function load() {
  if (api) return api; const koffi = require('koffi'), u = koffi.load('user32.dll'), g = koffi.load('gdi32.dll');
  return api = {
    koffi, extract: u.func('uint32 __stdcall PrivateExtractIconsW(str16 file, int index, int cx, int cy, _Out_ intptr_t *icon, _Out_ uint32 *id, uint32 n, uint32 flags)'),
    destroy: u.func('int32 __stdcall DestroyIcon(intptr_t icon)'), draw: u.func('int32 __stdcall DrawIconEx(intptr_t dc, int x, int y, intptr_t icon, int cx, int cy, uint32 step, intptr_t brush, uint32 flags)'),
    dc: g.func('intptr_t __stdcall CreateCompatibleDC(intptr_t dc)'), noDc: g.func('int32 __stdcall DeleteDC(intptr_t dc)'), select: g.func('intptr_t __stdcall SelectObject(intptr_t dc, intptr_t obj)'), drop: g.func('int32 __stdcall DeleteObject(intptr_t obj)'),
    bitmap: g.func('intptr_t __stdcall CreateDIBSection(intptr_t dc, void *info, uint32 use, _Out_ void **bits, intptr_t section, uint32 offset)'),
  };
}
function read(file, size = 48) {
  const a = load(), h = [0], id = [0], n = a.extract(file, 0, size, size, h, id, 1, 0); if (!n || n === 0xffffffff || !h[0]) return null;
  const info = Buffer.alloc(40), dc = a.dc(0), bits = [null]; info.writeUInt32LE(40, 0); info.writeInt32LE(size, 4); info.writeInt32LE(-size, 8); info.writeUInt16LE(1, 12); info.writeUInt16LE(32, 14);
  const b = a.bitmap(dc, info, 0, bits, 0, 0);
  try {
    if (!b) return null; const old = a.select(dc, b), ok = a.draw(dc, 0, 0, h[0], size, size, 0, 0, 3); a.select(dc, old);
    const pixels = Buffer.from(a.koffi.decode(bits[0], a.koffi.array('uint8', size * size * 4))); return ok && pixels.some((x) => x) ? { size, pixels } : null;
  } finally { if (b) a.drop(b); a.noDc(dc); a.destroy(h[0]); }
}
module.exports = { read };
