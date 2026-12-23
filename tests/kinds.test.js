const test = require('node:test'), assert = require('node:assert/strict');
const k = require('../src/core/kinds'), { createPresent } = require('../src/core/present');
const S = 'G:\\SteamLibrary\\steamapps\\common\\';
test('kinds: games by store, by Windows list and by engine; tools sold on Steam are not games', () => {
  const known = new Set(['d:\\meu\\jogo.exe', 'c:\\g\\chrome.exe', 'c:\\program files\\meta horizon\\support\\oculus-client\\client.exe']);
  for (const p of [S + 'Deadlock\\game\\bin\\win64\\deadlock.exe', 'D:\\Meu\\Jogo.exe', 'C:\\Riot Games\\VALORANT\\live\\ShooterGame\\Binaries\\Win64\\VALORANT-Win64-Shipping.exe', 'E:\\x\\Foo-Win64-Shipping.exe', 'C:\\Users\\u\\AppData\\Local\\Packages\\Microsoft.4297127D64EC6_8wekyb3d8bbwe\\LocalCache\\Local\\runtime\\bin\\javaw.exe', 'C:\\Users\\u\\AppData\\Local\\Roblox\\Versions\\version-1\\RobloxPlayerBeta.exe', 'C:\\XboxGames\\Forza\\Content\\forza.exe']) assert.equal(k.kindOf(p, known), 'game', p);
  for (const p of [S + 'wallpaper_engine\\wallpaper64.exe', S + 'VTube Studio\\VTube Studio.exe', S + 'SteamVR\\bin\\vrmonitor.exe', S + 'Foo\\FooLauncher.exe', 'C:\\Riot Games\\Riot Client\\RiotClientServices.exe', [...known][2], 'C:\\Program Files (x86)\\Steam\\steam.exe', 'C:\\Java\\bin\\javaw.exe']) assert.equal(k.kindOf(p, known), 'other', p);
  assert.equal(k.kindOf(S + 'Blender\\blender.exe', known), 'work'); assert.equal(k.kindOf('C:\\g\\chrome.exe', known), 'web'); assert.equal(k.kindOf('C:\\a\\Adobe Premiere Pro.exe'), 'work'); assert.equal(k.kindOf('C:\\a\\Discord.exe'), 'chat'); assert.equal(k.kindOf('C:\\a\\vlc.exe'), 'video');
});
test('parts of Windows, Tikko and installers never get a line', () => {
  for (const p of ['C:\\Windows\\System32\\LockApp.exe', 'C:\\Users\\u\\AppData\\Local\\Temp\\is-1.tmp\\setup.exe', 'C:\\Windows\\SystemApps\\a\\SearchHost.exe', '', 'C:\\a.txt']) assert.equal(k.listable(p), false, p);
  for (const p of ['C:\\Windows\\explorer.exe', 'C:\\a\\AfterFX.exe', 'D:\\Template\\a.exe']) assert.equal(k.listable(p), true, p);
});
test('names people recognize', () => { assert.equal(k.nameOf('C:\\Windows\\explorer.exe'), 'Área de trabalho e pastas'); assert.equal(k.nameOf('C:\\Windows\\explorer.exe', { en: true }), 'Desktop and folders'); assert.equal(k.nameOf('Q:\\Adobe\\Adobe After Effects 2025\\Support Files\\AfterFX.exe'), 'After Effects 2025'); assert.equal(k.nameOf('Q:\\steamapps\\common\\Foo Bar\\bin\\fb-Win64-Shipping.exe', { kind: 'game' }), 'Foo Bar'); assert.equal(k.nameOf('Q:\\Epic Games\\Baz\\x\\b.exe', { kind: 'game' }), 'Baz'); assert.equal(k.nameOf('Q:\\nada\\Coisa.exe'), 'Coisa'); });
test('a game that Windows lists later is recognized, and the list is not read all the time', () => { let t = 0, n = 0, l = new Set(); const f = k.createKinds({ list: () => { n++; return l; }, now: () => t }), p = 'D:\\j\\novo.exe'; assert.equal(f(p), 'other'); f(p); assert.equal(n, 1); l = new Set([p.toLowerCase()]); t = 61e3; assert.equal(f(p), 'game'); t = 999e3; assert.equal(f(p), 'game'); assert.equal(n, 2); });
test('present without a mouse: controller in a game, video in a browser, and limits', () => {
  let t = 0, pad = 'a', on = true; const p = createPresent({ pad: () => pad, held: () => on, now: () => t });
  assert.equal(p(30, 60, 'game', 'g'), 30); pad = 'b'; t = 1000; assert.equal(p(31, 60, 'game', 'g'), 0); t = 41000; assert.equal(p(71, 60, 'game', 'g'), 40, 'controller moved 40 s ago'); t = 90000; assert.equal(p(120, 60, 'game', 'g'), 89);
  assert.equal(p(120, 60, 'game', 'other'), 120, 'another game starts from nothing'); assert.equal(p(300, 60, 'web', 'c'), 0); on = false; assert.equal(p(300, 60, 'web', 'c'), 300); on = true; assert.equal(p(300, 60, 'work', 'ae'), 300, 'a video on another screen does not make a render active'); assert.equal(p(4 * 3600, 60, 'video', 'v'), 4 * 3600);
  const bad = createPresent({ pad: () => { throw new Error('x'); }, held: () => { throw new Error('x'); } }); assert.equal(bad(70, 60, 'game'), 70); assert.equal(bad(70, 60, 'web'), 70);
});
test('Windows answers for real', () => { const { padMark, screenHeld } = require('../src/core/present'); assert.equal(typeof padMark(), 'string'); assert.equal(typeof screenHeld(), 'boolean'); assert.ok(k.windowsGames() instanceof Set); });
