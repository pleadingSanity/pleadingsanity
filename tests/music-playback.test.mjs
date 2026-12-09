import test from 'node:test';
import assert from 'node:assert/strict';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function chromeBin() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/local/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ];
  return candidates.find((p) => p && existsSync(p)) || null;
}

test('the P.S AI player does not route audio through a Web Audio graph', () => {
  const ui = read('js/ps-playlists.js');
  const player = read('js/ps-radio-persist.js');
  assert.doesNotMatch(ui, /createMediaElementSource/);
  assert.doesNotMatch(player, /createMediaElementSource/);
  assert.match(player, /did not load\. Skipping to the next track/);
  assert.match(player, /setRepeatOne/);
  assert.match(player, /playsinline/);
  assert.match(read('music/index.html'), /id="ps-app-repeat"/);
  assert.match(read('music/index.html'), /id="ps-app-notice"/);
  assert.match(read('js/music-app-player.js'), /aiPlayer\(/);
  assert.match(read('css/music-immersive.css'), /prefers-reduced-motion/);
  assert.doesNotMatch(read('css/music-immersive.css'), /purple|pink|indigo|magenta|lime/i);
});

function startServer() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = join(root, path);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404); res.end('missing'); return;
    }
    const size = statSync(file).size;
    const type = TYPES[extname(file)] || 'application/octet-stream';
    const range = req.headers.range;
    const match = range && /^bytes=(\d+)-(\d*)$/.exec(range);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
      res.writeHead(206, {
        'Content-Type': type,
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1
      });
      createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': size });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => resolvePromise(server));
  });
}

test('headless playback: currentTime advances at 1280px and 360px', { timeout: 90000 }, async (t) => {
  const bin = chromeBin();
  if (!bin) {
    t.skip('Chrome is not installed in this environment');
    return;
  }
  const server = await startServer();
  const port = server.address().port;
  const chromePort = 9400 + Math.floor(Math.random() * 200);
  const profile = `/tmp/ps-music-play-${chromePort}`;
  const chrome = spawn(bin, [
    '--headless=new',
    `--remote-debugging-port=${chromePort}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--no-sandbox',
    '--autoplay-policy=no-user-gesture-required',
    'about:blank'
  ], { stdio: 'ignore' });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function targets() {
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${chromePort}/json/list`);
        if (res.ok) {
          const list = await res.json();
          const page = list.find((item) => item.type === 'page' && item.webSocketDebuggerUrl);
          if (page) return page;
        }
      } catch (e) { /* chrome still booting */ }
      await sleep(150);
    }
    throw new Error('Chrome devtools did not come up');
  }

  try {
    const page = await targets();
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    let seq = 0;
    const pending = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    });
    await new Promise((r) => ws.addEventListener('open', r, { once: true }));
    function send(method, params = {}) {
      const id = ++seq;
      return new Promise((resolvePromise, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout ' + method)), 20000);
        pending.set(id, (msg) => { clearTimeout(timer); resolvePromise(msg); });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }
    async function evalJs(expression) {
      const msg = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (msg.result && msg.result.exceptionDetails) {
        throw new Error(msg.result.exceptionDetails.text || 'eval failed');
      }
      return msg.result.result.value;
    }

    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: 'window.__audioContexts=0;const O=window.AudioContext;if(O){const W=function(){window.__audioContexts++;return new O(...arguments);};W.prototype=O.prototype;window.AudioContext=W;window.webkitAudioContext=W;}'
    });

    for (const width of [1280, 360]) {
      await send('Emulation.setDeviceMetricsOverride', {
        width, height: width < 500 ? 780 : 900, deviceScaleFactor: 1, mobile: width < 500
      });
      await send('Page.navigate', { url: `http://127.0.0.1:${port}/music/index.html` });
      await sleep(2500);
      const ready = await evalJs('!!(window.PSRadio && window.PSRadio.ready && window.PSRadio.ready() && window.PSRadio.catalog().length)');
      assert.equal(ready, true, 'catalog ready at ' + width);

      const selector = width < 500 ? '#play' : '#ps-ai-playlists-list .ps-track-btn';
      const point = await evalJs(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return null;
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const r = el.getBoundingClientRect();
        el.click();
        return { disabled: !!el.disabled, w: r.width, h: r.height };
      })()`);
      assert.ok(point && point.w > 8 && point.h > 8, 'control missing at ' + width + ' ' + JSON.stringify(point));
      assert.equal(point.disabled, false, 'play control disabled at ' + width);
      await sleep(1800);
      const first = await evalJs(`(() => {
        const a = document.getElementById('ps-app-audio');
        return { time: a ? a.currentTime : -1, paused: a ? a.paused : true, src: a ? a.currentSrc : '', contexts: window.__audioContexts || 0, label: (document.getElementById('ps-app-play') || {}).textContent || '' };
      })()`);
      await sleep(900);
      const second = await evalJs(`(() => {
        const a = document.getElementById('ps-app-audio');
        return a ? a.currentTime : -1;
      })()`);
      assert.equal(first.paused, false, 'paused at ' + width + ' ' + JSON.stringify(first));
      assert.match(first.src, /\/assets\/audio\/ps-ai\/.+\.mp3$/);
      assert.ok(second > first.time + 0.3, 'currentTime did not advance at ' + width + ' (' + first.time + ' -> ' + second + ')');
      assert.equal(first.contexts, 0, 'Web Audio captured the track at ' + width);
      assert.match(first.label, /Pause/);
    }
    ws.close();
  } finally {
    chrome.kill('SIGKILL');
    await new Promise((r) => server.close(r));
  }
});
