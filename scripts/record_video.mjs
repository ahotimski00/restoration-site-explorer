#!/usr/bin/env node
/**
 * Record a captioned walkthrough of the app as a 1920x1080 MP4, plus a poster JPEG.
 *
 * Usage:
 *   BASE_PATH=/restoration-site-explorer/ npm run build
 *   node scripts/record_video.mjs [--out docs/walkthrough.mp4] [--gl metal|swiftshader] [--test]
 *
 * Serves dist/ on a local port, drives headless Chrome over the DevTools Protocol
 * and stitches the captured frames with ffmpeg. The app runs in an iframe under a
 * dark caption band, so player controls never cover a caption. A drawn cursor and
 * click ripples are injected into the app. Hold scenes keep their real duration;
 * cursor glides are captured one frame per step so they stay smooth however slow
 * capture is. `--test` records only the first two scenes.
 * Needs Google Chrome and ffmpeg; no npm packages beyond the app's own.
 */
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const BASE = '/restoration-site-explorer/';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9335;
const CSS_W = 1600;
const CSS_H = 900;
const SCALE = 1.2; // 1920 x 1080 frames
const BAND = 72; // caption band height (CSS px) above the app
const FPS = 30;

const { values: args } = parseArgs({
  options: {
    out: { type: 'string', default: join(ROOT, 'docs', 'walkthrough.mp4') },
    gl: { type: 'string', default: 'metal' },
    test: { type: 'boolean', default: false },
  },
});
const OUT = resolve(args.out);
const POSTER = OUT.replace(/\.mp4$/, '_poster.jpg');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Local server: dist/ under BASE, plus the caption wrapper -------------------
const WRAPPER_HTML = `<!doctype html><meta charset="utf-8"><title>demo</title>
<style>
  html, body { margin: 0; height: 100%; background: #11171c; overflow: hidden; }
  #band { position: fixed; inset: 0 0 auto 0; height: ${BAND}px; display: flex; align-items: center;
    justify-content: center; padding: 0 40px; box-sizing: border-box; color: #fff; text-align: center;
    font: 500 24px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif; }
  #app { position: fixed; left: 0; top: ${BAND}px; width: 100%; height: calc(100% - ${BAND}px); border: 0;
    background: #fff; }
  #card { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 14px; background: #11171c; color: #fff; opacity: 0;
    font: 650 46px/1.2 system-ui, -apple-system, sans-serif; pointer-events: none; }
  #card.on { opacity: 1; }
  #card small { font: 400 22px/1.4 system-ui, -apple-system, sans-serif; opacity: .8; }
</style>
<div id="band"></div><iframe id="app" src="${BASE}"></iframe><div id="card"></div>
<script>
  const band = document.getElementById('band'), card = document.getElementById('card');
  window.__band = {
    caption(t) { band.textContent = t || ''; },
    card(title, sub) { card.innerHTML = '<div>' + title + '</div>' + (sub ? '<small>' + sub + '</small>' : '');
      card.classList.add('on'); },
  };
</script>`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.geojson': 'application/geo+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/__demo.html') {
    res.writeHead(200, { 'Content-Type': MIME['.html'] });
    res.end(WRAPPER_HTML);
    return;
  }
  if (!path.startsWith(BASE)) {
    res.writeHead(404).end();
    return;
  }
  let file = normalize(join(DIST, path.slice(BASE.length)));
  if (!file.startsWith(DIST)) {
    res.writeHead(403).end();
    return;
  }
  try {
    if (statSync(file).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

// ---- Chrome + CDP plumbing -------------------------------------------------------
const profile = mkdtempSync(join(tmpdir(), 'rse-video-chrome-'));
const frames = mkdtempSync(join(tmpdir(), 'rse-video-frames-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--user-data-dir=${profile}`,
    `--remote-debugging-port=${PORT}`,
    `--window-size=${CSS_W},${CSS_H}`,
    `--use-angle=${args.gl}`,
    '--enable-unsafe-swiftshader',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function pageSocketUrl() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(200);
  }
  throw new Error('Chrome did not expose a page target');
}

const ws = new WebSocket(await pageSocketUrl());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let nextId = 1;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    const { ok, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else ok(msg.result);
  }
});
const send = (method, params = {}) =>
  new Promise((ok, reject) => {
    const id = nextId++;
    pending.set(id, { ok, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

/** Evaluate in the wrapper page (caption band and end card). */
async function outer(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`JS error in: ${expression.slice(0, 90)}`);
  return r.result.value;
}
/** Evaluate in the app iframe. */
const js = (expr) =>
  outer(`document.getElementById('app').contentWindow.eval(${JSON.stringify(expr)})`);

// ---- Frames ----------------------------------------------------------------------
const shots = []; // { file, dur } in seconds of video time
async function shot() {
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
  const file = join(frames, `f${String(shots.length).padStart(5, '0')}.jpg`);
  writeFileSync(file, data, 'base64');
  shots.push({ file, dur: 1 / FPS });
  return file;
}
/** Capture for `seconds` of wall time; each frame lasts until the next one was taken. */
async function hold(seconds) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const t = Date.now();
    await shot();
    await sleep(Math.max(0, 1000 / FPS - (Date.now() - t)));
    shots.at(-1).dur = (Date.now() - t) / 1000;
  }
}
/** Swap the caption and hold long enough to read it (at least `seconds`). */
async function caption(text, seconds = 0) {
  await outer(`__band.caption(${JSON.stringify(text)})`);
  const words = text ? text.split(/\s+/).length : 0;
  await hold(Math.max(seconds, words ? 0.8 + words / 3.6 : 0));
}

// ---- Cursor ----------------------------------------------------------------------
const OVERLAY_JS = `(() => {
  if (window.__demo) return;
  const s = document.createElement('style');
  s.textContent = \`
  #demo-cursor{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none}
  #demo-cursor svg{position:relative;display:block;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))}
  #demo-cursor .halo{position:absolute;left:-19px;top:-20px;width:44px;height:44px;border-radius:50%;
    background:rgba(255,212,0,.42);box-shadow:0 0 0 2px rgba(240,180,0,.8)}
  .demo-ripple{position:fixed;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;
    border:3px solid #e8590c;z-index:2147483646;pointer-events:none;animation:demo-rip .55s ease-out forwards}
  @keyframes demo-rip{from{transform:scale(.3);opacity:1}to{transform:scale(1.7);opacity:0}}\`;
  document.head.appendChild(s);
  const cur = document.createElement('div');
  cur.id = 'demo-cursor';
  cur.innerHTML = '<div class="halo"></div>'
    + '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M3 2l7 19 2.6-7.4L20 11z" '
    + 'fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  document.body.append(cur);
  window.__demo = {
    place(x, y) { cur.style.transform = 'translate(' + (x - 3) + 'px,' + (y - 2) + 'px)'; },
    ripple(x, y) {
      const r = document.createElement('div'); r.className = 'demo-ripple';
      r.style.left = x + 'px'; r.style.top = y + 'px';
      document.body.appendChild(r); setTimeout(() => r.remove(), 700);
    },
  };
})()`;

let cur = [800, 420];
/** Center of the element an app-side JS expression returns, after scrolling it into view. */
async function center(elExpr) {
  const pos = await js(`(() => { const el = ${elExpr}; if (!el) return null;
    el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  if (!pos) throw new Error(`element not found: ${elExpr}`);
  return pos;
}
/** Glide the cursor, one captured frame per step. */
async function glide([x, y], ms = 700) {
  const steps = Math.max(1, Math.round((ms / 1000) * FPS));
  const [x0, y0] = cur;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = t * t * (3 - 2 * t);
    await js(`__demo.place(${x0 + (x - x0) * e}, ${y0 + (y - y0) * e})`);
    await shot();
  }
  cur = [x, y];
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: y + BAND });
}
async function click(elExpr, ms = 700) {
  const pos = await center(elExpr);
  await glide(pos, ms);
  await js(`__demo.ripple(${pos[0]}, ${pos[1]})`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', {
      type,
      x: pos[0],
      y: pos[1] + BAND,
      button: 'left',
      clickCount: 1,
    });
  }
  await hold(0.35);
}
async function key(keyName, times = 1) {
  for (let i = 0; i < times; i++) {
    for (const type of ['keyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key: keyName, code: keyName });
    }
    await hold(0.18);
  }
}

const $ = (sel) => `document.querySelector(${JSON.stringify(sel)})`;
const checkbox = (label) =>
  `[...document.querySelectorAll('.checkbox')].find(l => l.textContent.includes(${JSON.stringify(label)})).querySelector('input')`;

// ---- Scenes. Captions use only figures from README.md. ----------------------------
let posterFile = null;

async function sceneOverview() {
  await caption(
    '7,247 candidate restoration sites in New Jersey: hexagons of about 74 ha where converted land sits next to forest or wetland.',
    5,
  );
  await glide(await center($('.legend')), 900);
  await caption(
    'Color is a 0-100 score. More land to restore, more forest and wetland nearby and signs of wet soils all raise it.',
  );
}

async function sceneFilters() {
  await outer(
    '__band.caption("Filter by score, converted area, PAD-US protection status and converted land type.")',
  );
  await click(checkbox('Developed open space'));
  await hold(2.2);
  await click(checkbox('GAP 1-2'));
  await hold(1.6);
  await caption('The map, the site count and the charts update together.', 2);
  await outer('__band.caption("Raise the minimum score to keep the strongest candidates.")');
  const slider = $('.range input');
  await glide(await center(slider), 600);
  await js(`${slider}.focus()`);
  await key('ArrowRight', 10);
  await hold(2);
}

async function sceneCharts() {
  await js(
    `${$('.sidebar__scroll')}.scrollTo({ top: ${$('#charts-heading')}.offsetTop - 16, behavior: 'smooth' })`,
  );
  await hold(0.8);
  await glide(await center($('.chart--histogram')), 700);
  await caption('Score distribution and land cover area for the sites that pass the filters.', 3);
}

async function sceneSite() {
  await outer(
    '__band.caption("Pick a site from Top sites, or click a hexagon. The map zooms to it.")',
  );
  await click($('.top-sites__item'));
  await hold(4.5);
  await glide(await center($('.details__why')), 800);
  await caption(
    'Each site shows its land cover, protection status and a plain-English summary of why it was flagged.',
    4,
  );
  posterFile = shots.at(-1).file;
  await js(`${$('.details__why')}.scrollIntoView({ block: 'end', behavior: 'smooth' })`);
  await hold(2);
}

async function sceneAssistant() {
  await outer(
    '__band.caption("An Ask the assistant panel is ready for an LLM agent. Nothing is connected yet.")',
  );
  await click($('.assistant__toggle'));
  await hold(1.2);
  await click($('.assistant__intro .link-button'));
  await hold(0.8);
  await click($('.assistant__form button[type=submit]'));
  await hold(4);
}

async function sceneEnd() {
  await outer('__band.caption("")');
  await outer("__band.card('Restoration Site Explorer', 'Al Hotimski')");
  await hold(3);
}

const SCENES = [sceneOverview, sceneFilters, sceneCharts, sceneSite, sceneAssistant, sceneEnd];

// ---- Run ---------------------------------------------------------------------------
try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: CSS_W,
    height: CSS_H,
    deviceScaleFactor: SCALE,
    mobile: false,
  });
  await send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: 'light' }],
  });
  await send('Page.navigate', { url: `${ORIGIN}/__demo.html` });
  const deadline = Date.now() + 90_000;
  for (;;) {
    const ready = await outer(`(() => { const d = document.getElementById('app').contentDocument;
      return !!d && d.querySelectorAll('.top-sites__item').length > 0 && !d.querySelector('.map-overlay'); })()`);
    if (ready) break;
    if (Date.now() > deadline) throw new Error('the app never became ready');
    await sleep(500);
  }
  await sleep(8000); // let basemap tiles and hexagons finish drawing
  await js(OVERLAY_JS);
  await js(`__demo.place(${cur[0]}, ${cur[1]})`);

  for (const [i, scene] of (args.test ? SCENES.slice(0, 2) : SCENES).entries()) {
    console.log(`scene ${i + 1}: ${scene.name}`);
    await scene();
  }

  // Stitch: concat demuxer with per-frame durations, resampled to a constant FPS.
  const list = shots.map((s) => `file '${s.file}'\nduration ${s.dur.toFixed(4)}`).join('\n');
  const listFile = join(frames, 'frames.txt');
  writeFileSync(listFile, `${list}\nfile '${shots.at(-1).file}'\n`);
  mkdirSync(dirname(OUT), { recursive: true });
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    listFile,
    '-vf',
    `fps=${FPS},scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2`,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '22',
    '-preset',
    'medium',
    '-movflags',
    '+faststart',
    OUT,
  ]);
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    posterFile ?? shots[0].file,
    '-vf',
    'scale=1920:1080',
    '-q:v',
    '4',
    POSTER,
  ]);
  const secs = shots.reduce((a, s) => a + s.dur, 0);
  console.log(`saved ${OUT} (${secs.toFixed(1)} s, ${(statSync(OUT).size / 1e6).toFixed(1)} MB)`);
  console.log(`saved ${POSTER}`);
} finally {
  ws.close();
  chrome.kill();
  server.close();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
  rmSync(frames, { recursive: true, force: true });
}
