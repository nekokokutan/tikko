// Everything the tests write to Temp goes in one folder, removed at the end even when a test fails.
const fs = require('fs'), os = require('os'), path = require('path');
if (!process.env.TIKKO_CAIXA) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'tikko-caixa-')); process.env.TIKKO_CAIXA = d; process.env.TEMP = process.env.TMP = d;
  process.on('exit', () => { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* something still open: Windows takes it later */ } });
}
