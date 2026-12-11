import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// ============================================================================
// Muse Forge bridge test — proves Tier 1 phone -> printer send actually works
// through the local bridge, against a FAKE printer. No real printer needed,
// no real credentials: the serial / check code here are made-up test values
// (SNTESTAD5X0001 / abcdef12). NEVER put Shane's real serial, check code,
// IP, MAC or Printer ID in a test.
// ============================================================================

const BRIDGE_PORT = 18787;
const BRIDGE_ORIGIN = `http://127.0.0.1:${BRIDGE_PORT}`;
const PRINTER_PORT = 8898;
const PRINTER_IP = '127.0.0.1';
const FAKE_SERIAL = 'SNTESTAD5X0001';
const FAKE_CODE = 'abcdef12';
const WRONG_CODE = '00000000';

const bridgePath = new URL('../muse-forge/bridge/forge-bridge.js', import.meta.url);
const appPath = new URL('../muse-forge/app.js', import.meta.url);
const bridgeLib = await import(bridgePath);

// --- Fake AD5X --------------------------------------------------------------
// Mimics the real printer's HTTP API on port 8898, per the community docs:
// - HTTP status is always 200, even on failure — read the `code` field.
// - code 0 ok, -1 bad params/missing auth, 1 serial/check code wrong,
//   2 busy, 3 file not found, -2 LAN mode off.
// - Sends NO CORS headers and does NOT answer OPTIONS (like the real one).
const mock = {
  lanOff: false,
  detailCalls: [],
  uploads: [],
  prints: [],
  controls: [],
  lists: 0,
};

function mockHandler(req, res) {
  let body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', () => {
    const raw = Buffer.concat(body);
    const url = new URL(req.url, 'http://printer');
    const send = (obj) => {
      const s = JSON.stringify(obj);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(s) });
      res.end(s);
    };
    if (req.method !== 'POST') { res.writeHead(404); res.end(); return; }
    // JSON endpoints (/detail, /printGcode, /control, /gcodeList) carry the
    // auth in the JSON BODY (that is what the app sends, per the docs).
    // /uploadGcode is the only one that carries auth in HEADERS.
    const authJson = (j) => {
      const sn = j && j.serialNumber;
      const cc = j && j.checkCode;
      if (!sn || !cc) return { code: -1, message: 'missing serialNumber/checkCode' };
      if (sn !== FAKE_SERIAL || cc !== FAKE_CODE) return { code: 1, message: 'Access code is different' };
      if (mock.lanOff) return { code: -2, message: 'LAN mode off' };
      return null;
    };
    const authHeaders = (headersOk) => {
      const sn = req.headers.serialnumber;
      const cc = req.headers.checkcode;
      if (!sn || !cc) return { code: -1, message: 'missing serialNumber/checkCode' };
      if (sn !== FAKE_SERIAL || cc !== FAKE_CODE) return { code: 1, message: 'Access code is different' };
      if (mock.lanOff) return { code: -2, message: 'LAN mode off' };
      if (!headersOk) return { code: -1, message: 'bad params' };
      return null;
    };
    if (url.pathname === '/detail') {
      let j = {};
      try { j = JSON.parse(raw.toString('utf8')); } catch {}
      mock.detailCalls.push(j);
      const err = authJson(j);
      if (err) return send(err);
      return send({
        code: 0,
        detail: {
          status: 'ready', pid: 38, firmwareVersion: '3.1.8-1.1.1',
          measure: '220X220X220', name: 'AD5X-TEST',
          printProgress: 0, estimatedTime: 0, printDuration: 0,
          platTemp: 24, leftTemp: 22, rightTemp: 22, lightStatus: 'on',
        },
      });
    }
    if (url.pathname === '/uploadGcode') {
      const hasPart = raw.toString('utf8').includes('name="gcodeFile"');
      const m = raw.toString('utf8').match(/filename="([^"]+)"/);
      const err = authHeaders(req.headers.filesize && hasPart);
      if (err) return send(err);
      mock.uploads.push({ fileName: m ? m[1] : null, fileSize: req.headers.filesize, hasGcodeFilePart: hasPart });
      return send({ code: 0 });
    }
    if (url.pathname === '/printGcode') {
      let j = {};
      try { j = JSON.parse(raw.toString('utf8')); } catch {}
      const err = authJson(j) || ((!j.fileName || typeof j.levelingBeforePrint === 'undefined') ? { code: -1, message: 'bad params' } : null);
      if (err) return send(err);
      if (!mock.uploads.some((u) => u.fileName === j.fileName)) {
        return send({ code: 3, message: 'file does not exist' });
      }
      mock.prints.push(j.fileName);
      return send({ code: 0 });
    }
    if (url.pathname === '/control') {
      let j = {};
      try { j = JSON.parse(raw.toString('utf8')); } catch {}
      const err = authJson(j) || ((!j.payload || !j.payload.cmd) ? { code: -1, message: 'bad params' } : null);
      if (err) return send(err);
      mock.controls.push(j.payload);
      return send({ code: 0 });
    }
    if (url.pathname === '/gcodeList') {
      let j = {};
      try { j = JSON.parse(raw.toString('utf8')); } catch {}
      mock.lists += 1;
      const err = authJson(j);
      if (err) return send(err);
      return send({ code: 0, files: [{ fileName: 'benchy-test.gcode', size: 1234 }] });
    }
    res.writeHead(404); res.end();
  });
}

let mockServer;
let bridgeProc;

async function waitFor(url, timeoutMs = 8000) {
  const start = Date.now();
  for (;;) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {}
    if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${url}`);
    await new Promise((r) => setTimeout(r, 200));
  }
}

// --- Load the REAL app.js in a vm, as if opened from the bridge -----------
function makeEl() {
  const el = {
    textContent: '', innerHTML: '', hidden: false, value: '', disabled: false,
    style: {}, dataset: {}, className: '',
    _handlers: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener(type, fn) { el._handlers[type] = fn; },
    removeEventListener(type) { delete el._handlers[type]; },
    setAttribute() {}, getAttribute() { return null; },
    appendChild() {}, removeChild() {},
    querySelector() { return null; }, querySelectorAll() { return []; },
    focus() {}, click() { if (el._handlers.click) el._handlers.click(); }, closest() { return null; },
  };
  return el;
}

function fakeIdbRequest() {
  const req = {
    result: null, error: null, transaction: null,
    onsuccess: null, onerror: null, onupgradeneeded: null,
    addEventListener() {},
  };
  return req;
}
function fakeIdbStore() {
  return {
    indexNames: { contains() { return false; } },
    createIndex() {},
    add() { const r = fakeIdbRequest(); setTimeout(() => r.onsuccess && r.onsuccess({ target: r }), 0); return r; },
    put() { const r = fakeIdbRequest(); setTimeout(() => r.onsuccess && r.onsuccess({ target: r }), 0); return r; },
    getAll() { const r = fakeIdbRequest(); r.result = []; setTimeout(() => r.onsuccess && r.onsuccess({ target: r }), 0); return r; },
  };
}
function fakeIdbDb() {
  return {
    objectStoreNames: { contains() { return false; } },
    createObjectStore() { return fakeIdbStore(); },
    transaction() {
      return { objectStore() { return fakeIdbStore(); }, oncomplete: null, onerror: null, addEventListener() {} };
    },
  };
}

function loadApp(cfgSeed) {
  const fetchedUrls = [];
  const store = new Map(Object.entries(cfgSeed));
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const elsById = new Map();
  const documentStub = {
    getElementById: (id) => {
      if (!elsById.has(id)) elsById.set(id, makeEl());
      return elsById.get(id);
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => makeEl(),
    addEventListener() {},
    body: makeEl(),
    documentElement: makeEl(),
    activeElement: null,
  };
  const sandbox = {
    console,
    setTimeout, clearTimeout, setInterval, clearInterval,
    JSON, Math, Date, URL, URLSearchParams, AbortController,
    FormData, File, Blob,
    crypto: globalThis.crypto,
    navigator: { onLine: true, userAgent: 'node-test' },
    location: {
      protocol: 'http:', hostname: '127.0.0.1', port: String(BRIDGE_PORT),
      host: `127.0.0.1:${BRIDGE_PORT}`, href: `${BRIDGE_ORIGIN}/`,
      origin: BRIDGE_ORIGIN,
    },
    localStorage,
    document: documentStub,
    indexedDB: {
      open() {
        const req = fakeIdbRequest();
        req.result = fakeIdbDb();
        req.transaction = { objectStore: () => fakeIdbStore() };
        setTimeout(() => {
          if (req.onupgradeneeded) req.onupgradeneeded({ target: req });
          if (req.onsuccess) req.onsuccess({ target: req });
        }, 0);
        return req;
      },
    },
    fetch: async (url, opts) => {
      const resolved = new URL(String(url), BRIDGE_ORIGIN).toString();
      fetchedUrls.push(resolved);
      return fetch(resolved, opts);
    },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.window.__MUSE_FORGE_TEST__ = {};
  sandbox.window.scrollTo = () => {};
  sandbox.window.open = () => null;
  sandbox.window.confirm = () => true;
  sandbox.window.addEventListener = () => {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(appPath, 'utf8'), sandbox, { filename: 'muse-forge/app.js' });
  return { hook: sandbox.window.__MUSE_FORGE_TEST__, fetchedUrls, elsById };
}

const CFG_KEY = 'museforge.cfg.v1';
function cfgSeed(overrides = {}) {
  return {
    [CFG_KEY]: JSON.stringify({
      cloudUrl: '', printerIp: PRINTER_IP, bridgeHost: `127.0.0.1:${BRIDGE_PORT}`,
      printerId: 'flashforge-ad5x', serialNumber: FAKE_SERIAL, checkCode: FAKE_CODE,
      profile: 'ad5x-pla', demo: false, ...overrides,
    }),
  };
}

let app;

test.before(async () => {
  mockServer = http.createServer(mockHandler);
  await new Promise((res, rej) => {
    mockServer.once('error', rej);
    mockServer.listen(PRINTER_PORT, '127.0.0.1', res);
  });
  bridgeProc = spawn(process.execPath, [fileURLToPath(bridgePath)], {
    env: { ...process.env, PORT: String(BRIDGE_PORT) },
    stdio: 'ignore',
  });
  await waitFor(`${BRIDGE_ORIGIN}/bridge-status`);
  app = loadApp(cfgSeed());
  // Let the app's startup refreshNet()/refreshBridge() settle.
  await new Promise((r) => setTimeout(r, 300));
});

test.after(async () => {
  if (bridgeProc && !bridgeProc.killed) bridgeProc.kill();
  if (mockServer) await new Promise((r) => mockServer.close(r));
});

// --- Bridge itself ----------------------------------------------------------

test('bridge answers /bridge-status with CORS headers', async () => {
  const r = await fetch(`${BRIDGE_ORIGIN}/bridge-status`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const j = await r.json();
  assert.equal(j.ok, true);
  assert.equal(j.service, 'muse-forge-bridge');
  assert.equal(j.version, bridgeLib.VERSION);
});

test('bridge answers OPTIONS preflight (the real printer never does)', async () => {
  const r = await fetch(`${BRIDGE_ORIGIN}/printer/${PRINTER_IP}/detail`, { method: 'OPTIONS' });
  assert.equal(r.status, 204);
  assert.ok((r.headers.get('access-control-allow-headers') || '').includes('checkCode'));
});

test('bridge refuses a public IP (not an open proxy)', async () => {
  const r = await fetch(`${BRIDGE_ORIGIN}/printer/8.8.8.8/detail`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  assert.equal(r.status, 403);
  const j = await r.json();
  assert.equal(j.code, -1);
});

test('bridge refuses an unknown printer endpoint', async () => {
  const r = await fetch(`${BRIDGE_ORIGIN}/printer/${PRINTER_IP}/explode`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  assert.equal(r.status, 404);
});

test('bridge isPrivateIPv4 / sameNetwork units (incl. Shane\'s 10.x network shape)', () => {
  assert.equal(bridgeLib.isPrivateIPv4('10.177.213.245'), true);
  assert.equal(bridgeLib.isPrivateIPv4('192.168.0.240'), true);
  assert.equal(bridgeLib.isPrivateIPv4('8.8.8.8'), false);
  assert.equal(bridgeLib.sameNetwork('192.168.0.5', '192.168.0.240'), true);
  assert.equal(bridgeLib.sameNetwork('192.168.0.5', '10.177.213.245'), false);
  assert.equal(bridgeLib.sameNetwork('10.177.213.10', '10.177.213.245'), true);
  assert.equal(bridgeLib.sameNetwork('not-an-ip', '192.168.0.1'), null);
});

// --- App in bridge mode -----------------------------------------------------

test('app detects bridge mode from a plain-http LAN origin', () => {
  assert.equal(app.hook.bridgeMode(), true);
  assert.equal(app.hook.sameSubnet('192.168.0.5', '192.168.0.240'), true);
  assert.equal(app.hook.sameSubnet('192.168.0.5', '10.177.213.245'), false);
  assert.equal(app.hook.sameSubnet('not-an-ip', '192.168.0.1'), null);
});

test('Printer.find works through the bridge (mock AD5X, pid 38)', async () => {
  const before = app.fetchedUrls.length;
  const found = await app.hook.Printer.find(PRINTER_IP);
  assert.equal(found.found, true);
  assert.equal(found.model, 'AD5X');
  assert.equal(mock.detailCalls.length >= 1, true);
  assert.equal(mock.detailCalls[mock.detailCalls.length - 1].serialNumber, FAKE_SERIAL);
  // Every URL the app fetched for this call went to the bridge origin —
  // never direct to the printer (that is the mixed-content/CORS trap).
  const urls = app.fetchedUrls.slice(before);
  assert.ok(urls.length > 0, 'expected the app to fetch via the bridge');
  for (const u of urls) assert.ok(u.startsWith(`${BRIDGE_ORIGIN}/printer/${PRINTER_IP}/`), `app fetched ${u}`);
  assert.equal(urls.some((u) => u.startsWith(`http://${PRINTER_IP}:8898`)), false);
});

test('Printer.find with a wrong check code fails in plain words (code 1)', async () => {
  const bad = loadApp(cfgSeed({ checkCode: WRONG_CODE }));
  await assert.rejects(
    () => bad.hook.Printer.find(PRINTER_IP),
    (e) => /printer code 1: the printer said the serial number or check code is wrong/.test(e.message)
  );
});

test('Printer.find fails in plain words when LAN Only is off (code -2)', async () => {
  mock.lanOff = true;
  try {
    await assert.rejects(
      () => app.hook.Printer.find(PRINTER_IP),
      (e) => /printer code -2: LAN Only mode is off/.test(e.message)
    );
  } finally {
    mock.lanOff = false;
  }
});

test('uploadGcode sends auth as headers + a gcodeFile part, then printGcode starts it', async () => {
  await app.hook.Printer.find(PRINTER_IP);
  const gcode = '; test benchy\nG28\nM104 S200\n';
  const file = new File([gcode], 'benchy-test.gcode', { type: 'application/octet-stream' });
  const up = await app.hook.Printer.uploadGcode(file);
  assert.equal(up.code, 0);
  assert.equal(mock.uploads.length, 1);
  assert.equal(mock.uploads[0].fileName, 'benchy-test.gcode');
  assert.equal(mock.uploads[0].hasGcodeFilePart, true);
  assert.ok(Number(mock.uploads[0].fileSize) > 0);
  const started = await app.hook.Printer.printGcode('benchy-test.gcode', true);
  assert.equal(started.code, 0);
  assert.deepEqual(mock.prints, ['benchy-test.gcode']);
});

test('test-print button sends the REAL ready-sliced stand file and starts it', async () => {
  await app.hook.Printer.find(PRINTER_IP);
  mock.uploads.length = 0;
  mock.prints.length = 0;
  const before = app.fetchedUrls.length;
  const btn = app.elsById.get('sendTestPrintBtn');
  assert.ok(btn && btn._handlers && typeof btn._handlers.click === 'function', 'test-print button must be wired');
  btn._handlers.click();
  // Wait for the upload + print to land on the mock printer (2.6 MB file).
  const start = Date.now();
  while (!mock.prints.includes('ps-phone-ipad-stand.gcode')) {
    if (Date.now() - start > 15000) throw new Error('timed out waiting for the test print to reach the mock printer');
    await new Promise((r) => setTimeout(r, 200));
  }
  const up = mock.uploads.find((u) => u.fileName === 'ps-phone-ipad-stand.gcode');
  assert.ok(up, 'mock printer should have received the stand upload');
  assert.equal(up.hasGcodeFilePart, true);
  const realSize = fs.statSync(new URL('../muse-forge/ps-phone-ipad-stand.gcode', import.meta.url)).size;
  assert.equal(Number(up.fileSize), realSize, 'upload must carry the whole real file');
  assert.deepEqual(mock.prints, ['ps-phone-ipad-stand.gcode']);
  const fetched = app.fetchedUrls.slice(before);
  assert.ok(fetched.some((u) => u === `${BRIDGE_ORIGIN}/ps-phone-ipad-stand.gcode`), 'app must fetch the stand file from the bridge origin');
  const out = app.elsById.get('testPrintResult');
  assert.match(out.textContent, /accepted the print command/);
});

test('printGcode for a file never uploaded fails with code 3', async () => {
  await app.hook.Printer.find(PRINTER_IP);
  await assert.rejects(
    () => app.hook.Printer.printGcode('never-uploaded.gcode', true),
    (e) => /printer code 3/.test(e.message)
  );
});

test('control() sends the payload shape {payload:{cmd,args}}', async () => {
  await app.hook.Printer.find(PRINTER_IP);
  const r = await app.hook.Printer.control('lightControl_cmd', { on: true });
  assert.equal(r.code, 0);
  assert.equal(mock.controls.length, 1);
  assert.equal(mock.controls[0].cmd, 'lightControl_cmd');
  assert.deepEqual(mock.controls[0].args, { on: true });
});

test('listFiles() works through the bridge', async () => {
  await app.hook.Printer.find(PRINTER_IP);
  const files = await app.hook.Printer.listFiles();
  assert.equal(files.length, 1);
  assert.equal(files[0].name, 'benchy-test.gcode');
});

// --- Static shape guards ----------------------------------------------------

test('app.js carries the fixed upload/control shapes (no silent no-ops)', () => {
  const src = fs.readFileSync(appPath, 'utf8');
  assert.ok(src.includes("fd.append('gcodeFile'"), 'upload must name the part gcodeFile');
  assert.ok(src.includes('payload: { cmd: cmd, args:'), 'control must send payload {cmd, args}');
  assert.ok(src.includes("return '/printer/' + ip"), 'bridge mode must use relative /printer/<ip> URLs');
  assert.ok(src.includes('fileSize: String(file.size)'), 'upload must send the fileSize header');
});
