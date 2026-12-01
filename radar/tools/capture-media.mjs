// Captures the README media from demo mode, using the same approach as tests/smoke.mjs:
// a local static server, headless Chrome/Edge over the DevTools protocol (Node 22, no deps),
// and ffmpeg for the GIF.
//
//   node tools/capture-media.mjs [out-dir]        (default: ../docs/images)
//   BROWSER=/path/to/chrome FFMPEG=/path/to/ffmpeg node tools/capture-media.mjs
//
// Writes radar-normal.png, radar-sos.png and radar-demo.gif (about 10 s, 360 px wide).
// Uses ?demo=1&shots=1, which hides the compass hint that headless browsers always show.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, '..', 'docs', 'images'));
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const W = 412, H = 860, DPR = 2, GIF_W = 360, GIF_FPS = 10;
const SPEED = 2;                  // demo seconds per real second
const GIF_FROM = 12, GIF_TO = 32; // demo seconds: 8 s normal, SOS from 20 s, so ~6 s of SOS
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- static server ---------- */
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json',
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(data);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

/* ---------- browser ---------- */
const browserPath = [
  process.env.BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
].filter(Boolean).find((c) => fs.existsSync(c));
if (!browserPath) throw new Error('No Chrome/Edge found; set BROWSER=/path/to/chrome');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'trek-radar-media-'));
const frameDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trek-radar-frames-'));
const browser = spawn(browserPath, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--window-size=${W},${H}`, 'about:blank',
], { stdio: 'ignore' });

let exitCode = 1;
try {
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(150);
  const dport = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim();
  const page = (await (await fetch(`http://127.0.0.1:${dport}/json/list`)).json()).find((t) => t.type === 'page');

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let nextId = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) for (const l of listeners) l(msg);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const screenshot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64');

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: true });
  const loaded = new Promise((r) => listeners.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
  await send('Page.navigate', { url: `${base}/?demo=1&shots=1&speed=${SPEED}` });
  await loaded;
  const t0 = Date.now();
  const demoNow = () => ((Date.now() - t0) / 1000) * SPEED;
  const at = (demoSeconds) => sleep(Math.max(0, t0 + (demoSeconds / SPEED) * 1000 - Date.now()));

  // GIF frames: screenshot as fast as the browser allows, keep the real time of each frame,
  // and let ffmpeg resample to a steady frame rate.
  fs.mkdirSync(OUT, { recursive: true });
  await at(GIF_FROM);
  const frames = [];
  let shotNormal = false, shotSos = false;
  while (demoNow() < GIF_TO) {
    const t = Date.now();
    const png = await screenshot();
    const file = path.join(frameDir, `f${String(frames.length).padStart(4, '0')}.png`);
    fs.writeFileSync(file, png);
    frames.push({ file, t });
    const d = demoNow();
    if (!shotNormal && d >= 16) { fs.writeFileSync(path.join(OUT, 'radar-normal.png'), png); shotNormal = true; }
    if (!shotSos && d >= 28) { fs.writeFileSync(path.join(OUT, 'radar-sos.png'), png); shotSos = true; }
  }
  const end = Date.now();
  const list = frames.map((f, i) => `file '${f.file.replace(/\\/g, '/')}'\nduration ${(((frames[i + 1]?.t ?? end) - f.t) / 1000).toFixed(3)}`);
  list.push(`file '${frames.at(-1).file.replace(/\\/g, '/')}'`); // concat demuxer needs the last file twice
  const listFile = path.join(frameDir, 'frames.txt');
  fs.writeFileSync(listFile, list.join('\n'));
  console.log(`captured ${frames.length} frames over ${((end - frames[0].t) / 1000).toFixed(1)} s`);

  const gif = path.join(OUT, 'radar-demo.gif');
  const ff = spawnSync(FFMPEG, [
    '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile,
    '-vf', `fps=${GIF_FPS},scale=${GIF_W}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
    '-loop', '0', gif,
  ], { stdio: 'inherit' });
  if (ff.status !== 0) throw new Error(`ffmpeg failed (${ff.error?.message ?? ff.status}); set FFMPEG=/path/to/ffmpeg`);

  for (const f of ['radar-normal.png', 'radar-sos.png', 'radar-demo.gif']) {
    console.log(`${path.join(OUT, f)}  ${(fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0)} KB`);
  }
  ws.close();
  exitCode = 0;
} catch (err) {
  console.error('Capture failed:', err);
} finally {
  browser.kill();
  server.close();
  await sleep(500);
  for (const d of [profile, frameDir]) { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* browser may still hold files */ } }
  process.exit(exitCode);
}
