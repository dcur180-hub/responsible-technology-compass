// Prints the deliverables' PDFs and the poster image from the print pages, using a local Edge or Chrome
// in headless mode. Node built-ins only. Run after editing content.json, from the folder that holds index.html:
//   node build/export.mjs
// It builds the site, serves it on 127.0.0.1 for the browser, prints, then builds again so the download
// links show the new file sizes. Set CHROME_PATH to use a particular browser.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { EXPORT_JOBS, exportHash } from './export-hash.mjs';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const build = () => { const r = spawnSync(process.execPath, [path.join(SITE, 'build', 'build.mjs')], { stdio: 'inherit' }); if (r.status) process.exit(r.status); };
build();
const C = JSON.parse(fs.readFileSync(path.join(SITE, 'src', 'content.json'), 'utf8'));

/* ---------- a static server, so the browser never sees a file:// path ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
  const p = path.join(SITE, u || 'index.html');
  if (!p.startsWith(SITE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

/* ---------- the browser ---------- */
const candidates = [process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'].filter(Boolean);
const exe = candidates.find((c) => fs.existsSync(c));
if (!exe) { console.error('No Edge or Chrome found. Set CHROME_PATH.'); process.exit(1); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'rtc-export-'));
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--disable-background-networking', '--disable-sync', '--disable-component-update', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = '';
  const timer = setTimeout(() => reject(new Error('The browser did not start')), 30000);
  browser.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(timer); resolve(m[1]); } });
});

const ws = new WebSocket(wsUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let seq = 0; const pending = new Map(); const waiters = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { const { resolve, reject } = pending.get(msg.id); pending.delete(msg.id); msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result); return; }
  for (const w of [...waiters]) if (w.method === msg.method && w.sessionId === msg.sessionId) { waiters.splice(waiters.indexOf(w), 1); w.resolve(msg.params); }
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const once = (method, sessionId) => new Promise((resolve) => waiters.push({ method, sessionId, resolve }));

async function open(url, { print = false, width = 1280, height = 900, scale = 1 } = {}) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }, sessionId);
  if (print) await send('Emulation.setEmulatedMedia', { media: 'print' }, sessionId);
  const loaded = once('Page.loadEventFired', sessionId);
  await send('Page.navigate', { url }, sessionId);
  await loaded;
  await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true }, sessionId);
  return { targetId, sessionId };
}

// Blank the browser's name and version in the PDF's document information, keeping every byte offset.
function scrub(buf) {
  let s = buf.toString('latin1');
  s = s.replace(/\/(Creator|Producer)\s*\(((?:\\.|[^\\)])*)\)/g, (m, k, v) => `/${k} (${' '.repeat(v.length)})`);
  return Buffer.from(s, 'latin1');
}

const manifest = {};
try {
  for (const job of EXPORT_JOBS(C)) {
    const out = path.join(SITE, 'assets', job.file);
    if (job.kind === 'pdf') {
      const { targetId, sessionId } = await open(BASE + job.page);
      const { data } = await send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false, generateTaggedPDF: true, generateDocumentOutline: true }, sessionId);
      const pdf = scrub(Buffer.from(data, 'base64'));
      const leak = pdf.toString('latin1').match(/127\.0\.0\.1|localhost|file:\//);
      if (leak) throw new Error(`${job.file} contains a local address (${leak[0]})`);
      fs.writeFileSync(out, pdf);
      await send('Target.closeTarget', { targetId });
    } else {
      const { targetId, sessionId } = await open(BASE + job.page, { print: true, width: 1123, height: 1588, scale: 2 });
      const { result } = await send('Runtime.evaluate', { expression: 'JSON.stringify(document.querySelector(".poster-sheet").getBoundingClientRect())', returnByValue: true }, sessionId);
      const r = JSON.parse(result.value);
      const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 } }, sessionId);
      fs.writeFileSync(out, Buffer.from(data, 'base64'));
      await send('Target.closeTarget', { targetId });
    }
    (manifest[job.page] ||= { hash: exportHash(SITE, job.page), files: [] }).files.push(job.file);
    console.log('Exported', job.file, `(${Math.round(fs.statSync(out).size / 1024)} KB)`);
  }
} finally {
  const exited = new Promise((r) => (browser.exitCode !== null ? r() : browser.once('exit', r)));
  try { await send('Browser.close'); } catch { /* already closed */ }
  ws.close(); server.close();
  await Promise.race([exited, new Promise((r) => setTimeout(r, 15000))]);
  if (browser.exitCode === null) { browser.kill(); await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]); }
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); }
  catch { console.warn('Could not remove the browser\'s temporary profile; it is in the system temp folder as ' + path.basename(profile)); }
}
fs.writeFileSync(path.join(SITE, 'assets', 'exports.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
build();
