#!/usr/bin/env node
/**
 * Record docs/demo.gif and docs/screenshot.png by driving headless Chrome over
 * the DevTools Protocol, then stitching frames with ffmpeg.
 *
 * Usage: node scripts/record_demo.mjs [url]   (default http://localhost:5180/)
 * Needs: Google Chrome, ffmpeg, and the app running at the URL.
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const URL_TO_RECORD = process.argv[2] ?? 'http://localhost:5180/';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WIDTH = 1280;
const HEIGHT = 800;
const FPS = 6; // capture rate; playback is slowed 1.5x below
const PORT = 9333;
const DOCS = resolve(import.meta.dirname, '..', 'docs');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Chrome + CDP plumbing ----------------------------------------------------
const profile = mkdtempSync(join(tmpdir(), 'rse-chrome-'));
const frames = mkdtempSync(join(tmpdir(), 'rse-frames-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--user-data-dir=${profile}`,
    `--remote-debugging-port=${PORT}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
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
    const { resolve: ok, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else ok(msg.result);
  }
});
const send = (method, params = {}) =>
  new Promise((ok, reject) => {
    const id = nextId++;
    pending.set(id, { resolve: ok, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) =>
  (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result
    .value;

// ---- Recording helpers ----------------------------------------------------------
let frameNo = 0;
async function capture() {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(frames, `f${String(frameNo++).padStart(4, '0')}.png`), data, 'base64');
}
/** Capture frames at FPS for `seconds` of wall time. */
async function hold(seconds) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const t = Date.now();
    await capture();
    await sleep(Math.max(0, 1000 / FPS - (Date.now() - t)));
  }
}
async function waitFor(expression, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await evaluate(expression)) return;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}
async function key(code, keyName, times = 1) {
  for (let i = 0; i < times; i++) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code });
    await capture();
  }
}

// ---- Script ----------------------------------------------------------------------
try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.navigate', { url: URL_TO_RECORD });
  await waitFor(
    "document.querySelectorAll('.top-sites__item').length > 0 && !document.querySelector('.map-overlay')",
  );
  await sleep(8000); // let basemap tiles and hexagons finish drawing

  mkdirSync(DOCS, { recursive: true });
  const still = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(DOCS, 'screenshot.png'), still.data, 'base64');

  // 1. Statewide view.
  await hold(2);
  // 2. Drop developed open space; map and charts update together.
  await evaluate(
    "[...document.querySelectorAll('.checkbox')].find(l => l.textContent.includes('Developed open space')).querySelector('input').click()",
  );
  await hold(2);
  // 3. Raise the minimum score with the keyboard.
  await evaluate("document.querySelector('.range input').focus()");
  await key('ArrowRight', 'ArrowRight', 8);
  await hold(1.5);
  // 4. Scroll the sidebar to the charts and Top sites.
  await evaluate(
    "document.querySelector('.sidebar__scroll').scrollTo({ top: document.querySelector('#charts-heading').offsetTop - 16 })",
  );
  await hold(2.5);
  // 5. Pick the top site: details open, map zooms and highlights it.
  await evaluate("document.querySelector('.top-sites__item').click()");
  await hold(5);
  // 6. Ask the (placeholder) assistant.
  await evaluate("document.querySelector('.assistant__toggle').click()");
  await hold(1);
  await evaluate("document.querySelector('.assistant__intro .link-button').click()");
  await hold(0.5);
  await evaluate("document.querySelector('.assistant__form button[type=submit]').click()");
  await hold(3);

  const count = readdirSync(frames).length;
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-framerate',
    String(FPS),
    '-i',
    join(frames, 'f%04d.png'),
    '-vf',
    'setpts=1.5*PTS,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    join(DOCS, 'demo.gif'),
  ]);
  console.log(`Wrote docs/screenshot.png and docs/demo.gif from ${count} frames`);
} finally {
  ws.close();
  chrome.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
  rmSync(frames, { recursive: true, force: true });
}
