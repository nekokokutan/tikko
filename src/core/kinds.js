// What kind of program is it? work, game, video, chat, web or other. The person's own choice always wins (see main.js).
// Games come from what Windows already knows (Game Bar's list) and from the folders of the game stores. Nothing is sent or looked up online,
// and nothing is hooked, injected or opened inside the game.
const fs = require('fs'), path = require('path');
const { idOf } = require('./clock');
const KINDS = ['work', 'game', 'video', 'chat', 'web', 'other'], isKind = (k) => KINDS.includes(k);
const low = (p) => String(p || '').toLowerCase(), exeOf = (p) => low(p).split('\\').pop().replace(/\.exe$/, '');

const LIST = {
  work: `afterfx photoshop illustrator indesign audition animate dreamweaver lightroom lightroomcc bridge acrobat acrord32 adobemediaencoder blender blender-launcher cinema4d maya 3dsmax houdini houdinifx zbrush nuke resolve
    vegas180 vegas190 vegas200 vegas210 vegas220 capcut kdenlive shotcut clipstudiopaint krita gimp inkscape figma canva designer photo publisher affinity coreldrw aseprite paintdotnet sai sai2 medibangpaintpro
    cubismeditor5 cubismeditor4 spine unity unrealeditor godot rpgmaker code cursor devenv rider64 idea64 pycharm64 webstorm64 phpstorm64 clion64 goland64 studio64 sublime_text notepad++ winword excel powerpnt outlook olk onenote msaccess
    mspub visio winproj soffice swriter scalc simpress wps et wpp notion obsidian evernote trello clickup todoist asana linear miro obs64 obs32 streamlabs xsplit.core fl64 fl reaper cubase13 cubase14 protools audacity izotope
    acad sketchup revit sldworks fusion360 rhino windowsterminal putty mobaxterm winscp filezilla githubdesktop gitkraken sourcetree postman dbeaver docker heidisql claude chatgpt texstudio zotero`,
  chat: 'discord discordptb discordcanary whatsapp whatsapp.root telegram signal slack ms-teams teams msteams zoom skype messenger element ciscocollabhost webex guilded ts3client_win64 teamspeak line viber kakaotalk wechat weixin mumble thunderbird',
  video: 'vlc mpc-hc mpc-hc64 mpc-be mpc-be64 potplayermini potplayermini64 stremio stremio-shell-ng plex plexhtpc kmplayer kmplayer64 wmplayer mpv mpvnet smplayer microsoft.media.player video.ui netflix primevideo disneyplus jellyfinmediaplayer kodi twitchui crunchyroll',
  web: 'chrome msedge firefox opera brave vivaldi arc librewolf waterfox zen chromium thorium floorp comet dia iexplore yandex browser maxthon',
};
const EXE = new Map(Object.entries(LIST).flatMap(([k, s]) => s.split(/\s+/).map((x) => [x, k])));
const LIKE = [[/^(adobe premiere pro|premiere pro|adobe photoshop|adobe after effects|character animator|ableton live .*|cinema 4d|github desktop|docker desktop|studio one|unity hub|epic pen)$/, 'work']];

const STORES = /\\(steamapps\\common|epic games|riot games|xboxgames|gog galaxy\\games|gog games|ubisoft game launcher\\games|ea games|origin games|rockstar games|battlestate games)\\/i;
const HOME = /\\(\.minecraft|roblox\\versions|osu!|league of legends)\\|\\microsoft\.4297127d64ec6[^\\]*\\.*\\javaw?\.exe$/i; // games that live outside the stores
// Sold or listed as games, but they are tools, launchers or desktop toys.
const NOT = /\\(steamvr|wallpaper_engine|blender|obs studio|soundpad|aseprite|krita|godot engine|rpg maker[^\\]*|vtube studio|vseeface|warudo|animaze[^\\]*|live2d[^\\]*|lossless scaling|sharex|3dmark[^\\]*|bongocat|crosshair[^\\]*|voicemod|virtual desktop|fps monitor|displayfusion|meta horizon|launcher|riot client|steamworks shared)\\|\\[^\\]*(launcher|crash|setup|install|unins|anticheat|battleye|webhelper|redist|updater|benchmark)[^\\]*\.exe$|\\(riotclient|leagueclient)[^\\]*\.exe$/i;
const isGame = (p, known = new Set()) => !!p && !NOT.test(p) && (known.has(low(p)) || STORES.test(p) || HOME.test(p) || /-win(64|gdk)-shipping\.exe$/i.test(p));
function kindOf(p, known) {
  const e = exeOf(p); if (EXE.has(e)) return EXE.get(e); for (const [re, k] of LIKE) if (re.test(e)) return k;
  return isGame(p, known) ? 'game' : 'other';
}
// Never listed by themselves: parts of Windows and installers running from the temporary folder.
const HIDDEN = /\\(applicationframehost|textinputhost|shellexperiencehost|shellhost|searchhost|searchapp|searchui|startmenuexperiencehost|lockapp|logonui|consent|screenclippinghost|dwm|sihost|ctfmon|rundll32|dllhost|openwith|credentialuibroker|systemsettingsadminflows|useroobebroker|crashpad_handler|werfault|electron)\.exe$|\\(temp|tmp)\\.*\.exe$|\\\$?windows\.~(bt|ws)\\|\\package cache\\/i;
const listable = (p) => /^[a-z]:\\.+\.exe$/i.test(p) && !HIDDEN.test(p);

// ---------------------------------------------------------------- Windows
let api = null;
function load() {
  if (api) return api; const koffi = require('koffi'), a = koffi.load('advapi32.dll'), v = koffi.load('version.dll');
  return api = {
    open: a.func('int32 __stdcall RegOpenKeyExW(intptr_t root, str16 path, uint32 opt, uint32 access, _Out_ intptr_t *key)'), shut: a.func('int32 __stdcall RegCloseKey(intptr_t key)'),
    each: a.func('int32 __stdcall RegEnumKeyExW(intptr_t key, uint32 i, _Out_ uint16 *name, _Inout_ uint32 *len, void *r, void *c, void *cl, void *t)'),
    value: a.func('int32 __stdcall RegGetValueW(intptr_t key, str16 sub, str16 name, uint32 flags, void *type, _Out_ uint16 *data, _Inout_ uint32 *bytes)'),
    infoSize: v.func('uint32 __stdcall GetFileVersionInfoSizeW(str16 file, _Out_ uint32 *h)'), infoRead: v.func('bool __stdcall GetFileVersionInfoW(str16 file, uint32 h, uint32 len, _Out_ uint8 *data)'),
  };
}
const text = (b) => { const i = b.indexOf(0); return String.fromCharCode(...b.subarray(0, i < 0 ? b.length : i)); };
// HKCU\System\GameConfigStore: the programs Windows treats as games.
function windowsGames() {
  const a = load(), out = new Set(), key = [0]; if (a.open(-2147483647, 'System\\GameConfigStore\\Children', 0, 0x20019, key) !== 0) return out;
  try {
    for (let i = 0; i < 5000; i++) {
      const n = new Uint16Array(256), len = [256]; if (a.each(key[0], i, n, len, null, null, null, null) !== 0) break;
      const v = new Uint16Array(1024), size = [2048]; if (a.value(key[0], text(n), 'MatchedExeFullPath', 2, null, v, size) === 0) { const p = low(text(v)); if (/\.exe$/.test(p)) out.add(p); }
    }
  } finally { a.shut(key[0]); }
  return out;
}
const KEY = Buffer.from('FileDescription\0', 'utf16le');
function described(p) {
  let name = '';
  try {
    const a = load(), size = a.infoSize(p, [0]); if (!size) return '';
    const b = Buffer.alloc(size); let i = a.infoRead(p, 0, size, b) ? b.indexOf(KEY) : -1;
    if (i >= 0) { i = (i + KEY.length + 3) & ~3; let j = i; while (j + 1 < size && b.readUInt16LE(j)) j += 2; name = b.toString('utf16le', i, j).replace(/[\u0000-\u001f®™©]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  } catch { /* no description */ }
  return name.length < 2 || name.length > 48 || /\.(exe|dll)$/i.test(name) ? '' : name;
}
// Steam keeps the name and number of each game next to it, in steamapps\appmanifest_<number>.acf.
function steamApp(p) {
  const m = /^(.*\\steamapps)\\common\\([^\\]+)\\/i.exec(p); if (!m) return null;
  try { for (const f of fs.readdirSync(m[1])) { if (!/^appmanifest_\d+\.acf$/i.test(f)) continue; const t = fs.readFileSync(path.join(m[1], f), 'utf8'), d = /"installdir"\s+"([^"]+)"/i.exec(t), n = /"name"\s+"([^"]+)"/i.exec(t); if (d && n && low(d[1]) === low(m[2])) return { id: f.slice(12, -4), name: n[1].replace(/[®™©]/g, '').trim(), lib: m[1] }; } } catch { /* the folder name is used */ }
  return { id: '', name: m[2], lib: m[1] };
}
const steamName = (p) => (steamApp(p) || { name: '' }).name;
const FRIENDLY = { explorer: ['Área de trabalho e pastas', 'Desktop and folders'], systemsettings: ['Configurações do Windows', 'Windows Settings'], javaw: ['Minecraft', 'Minecraft'], robloxplayerbeta: ['Roblox', 'Roblox'], afterfx: ['After Effects', 'After Effects'], 'adobe premiere pro': ['Premiere Pro', 'Premiere Pro'], photoshop: ['Photoshop', 'Photoshop'] };
// A name people recognize. After Effects keeps the year, since two versions can live side by side.
function nameOf(p, { kind = '', en = false } = {}) {
  const e = exeOf(p), plain = String(p).split('\\').pop().replace(/\.exe$/i, '');
  if (e === 'javaw' && kind !== 'game') return described(p) || plain;
  if (FRIENDLY[e]) { const year = /adobe [^\\]*?(20\d\d)\\/i.exec(p); return FRIENDLY[e][en ? 1 : 0] + (year ? ' ' + year[1] : ''); }
  if (kind === 'game') { const s = steamName(p) || (STORES.exec(p) && p.slice(STORES.exec(p).index + STORES.exec(p)[0].length).split('\\')[0]); if (s && !/\.exe$/i.test(s)) return s.slice(0, 60); }
  const d = described(p), ship = /-Win(64|GDK)-Shipping$/i; if (!ship.test(plain)) return (d || plain).slice(0, 60);
  // Unreal games often carry only the code name: SilverPalaceClient-Win64-Shipping -> Silver Palace
  const s = (d && !ship.test(d) && !/^bootstrappackagedgame$/i.test(d) ? d : plain).replace(ship, ''); return (/\s/.test(s) ? s : s.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/(\S)[ _-]?(client|game)$/i, '$1').replace(/_/g, ' ').trim() || s).slice(0, 60);
}

// Remembers what was recognized. For the others, Windows' list is read again, at most once a minute: a game may only show up there after it opens.
function createKinds({ list = windowsGames, now = Date.now } = {}) {
  let known = new Set(), at = -1e12; const seen = new Map();
  return (p) => { const k = idOf(p); if (seen.has(k)) return seen.get(k); if (now() - at > 60e3) { try { known = list(); } catch { /* the folders still tell */ } at = now(); } const r = kindOf(p, known); if (r !== 'other') seen.set(k, r); return r; };
}
module.exports = { KINDS, isKind, kindOf, isGame, listable, nameOf, createKinds, windowsGames, steamApp };
