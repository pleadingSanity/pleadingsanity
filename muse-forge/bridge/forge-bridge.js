#!/usr/bin/env node
/* Muse Forge bridge — makes Tier 1 phone-to-printer send actually work.
 *
 * WHY THIS EXISTS (plain words): the Muse Forge app on the public site is
 * served over https, and your phone browser blocks https pages from talking
 * to a plain-http printer on your Wi-Fi (mixed content), and the printer
 * sends no CORS headers so even a plain-http page on another site is
 * blocked. The ONLY way a phone browser can reach the printer is through
 * a small helper on your own Wi-Fi that (a) serves the app over plain http
 * on your local network and (b) forwards the printer calls for it, on the
 * same origin — so there is no mixed content and no CORS problem.
 *
 * WHAT IT DOES:
 *  - Serves the Muse Forge app (the folder above this one) over plain http
 *    on your local network, port 8787. Open http://<this-pc-ip>:8787/ on
 *    your phone. That is the app, served from your own PC.
 *  - Forwards POST /printer/<printer-ip>/<endpoint> to
 *    http://<printer-ip>:8898/<endpoint> (the Flashforge AD5X local API),
 *    with the serial number + check code the app sends, and adds CORS
 *    headers so the app can read the answer.
 *  - Redirects /assets/* to the live pleadingsanity.co.uk site, so the
 *    logo images load (they live there, not in this folder).
 *  - GET /bridge-status returns { ok, service, version, lanIps } so the
 *    app can check the bridge is up and compare networks.
 *
 * SAFETY (read this):
 *  - LAN ONLY. This bridge listens on your own Wi-Fi and has NO password.
 *    Never expose it to the internet (no port forwarding, no public IP).
 *    Anyone on your Wi-Fi could reach your printer through it — that is
 *    the point, and it is also the risk. Run it only while you are
 *    printing, on a Wi-Fi you trust, and close it when you are done.
 *  - It only forwards to PRIVATE addresses (10.x, 172.16-31.x, 192.168.x,
 *    localhost) on port 8898, and only to the Flashforge endpoints the app
 *    uses. It will refuse a public address — it is not an open proxy.
 *  - Your printer serial number and check code stay on your own network.
 *    They are sent only to your printer, never anywhere else.
 *
 * RUN IT:  node forge-bridge.js
 *  (or double-click start-bridge.bat on Windows). Needs Node.js — install
 *  it once from https://nodejs.org (LTS) if `node` is not found.
 *  Set a port with:  PORT=8888 node forge-bridge.js
 *  Pre-set a printer with:  PRINTER_IP=192.168.0.10 node forge-bridge.js
 *  (the app sends the printer IP itself, so PRINTER_IP is optional.)
 *
 * TEST IT (no printer needed): the repo test tests/muse-forge-bridge.test.mjs
 * starts this bridge against a fake printer and proves the whole chain.
 */
'use strict';

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

var VERSION = '1.0.0';
var APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // muse-forge/
var LIVE_SITE = 'https://pleadingsanity.co.uk';
var PORT = parseInt(process.env.PORT || '8787', 10) || 8787;
var PRINTER_IP = (process.env.PRINTER_IP || '').trim();

/* Flashforge endpoints the app uses. Anything else is refused. */
var ALLOWED_ENDPOINTS = {
  detail: true, uploadGcode: true, printGcode: true, control: true,
  gcodeList: true, gcodeThumb: true, product: true
};

/* Headers the app sends that the printer needs (lowercased by Node).
   Everything else the app sends is dropped, so the bridge never forwards
   a stray header to the printer. */
var FORWARD_HEADERS = [
  'content-type', 'content-length', 'serialnumber', 'checkcode',
  'filesize', 'printnow', 'levelingbeforeprint', 'flowcalibration',
  'usematlstation', 'gcodetoolcnt', 'materialmappings',
  'firstlayerinspection', 'timelapsevideo'
];

var MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

function isPrivateIPv4(ip) {
  if (ip === '127.0.0.1' || ip === 'localhost') return true;
  var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip || '');
  if (!m) return false;
  var a = +m[1], b = +m[2], c = +m[3], d = +m[4];
  if ([a, b, c, d].some(function (n) { return n < 0 || n > 255; })) return false;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

/* Same-network check (a /24): do the bridge and the printer share the
   first three octets? Home and hotspot networks are normally /24, so this
   is the right check for Shane's setup. It is a warning, not a proof —
   a /16 or a routed network can still work — but a mismatch here almost
   always means "different Wi-Fi, it will not reach". */
function sameNetwork(ipA, ipB) {
  function octets(ip) {
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip || '');
    return m ? [m[1], m[2], m[3]] : null;
  }
  var a = octets(ipA), b = octets(ipB);
  if (!a || !b) return null;
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function lanIps() {
  var out = [];
  var ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(function (name) {
    ifs[name].forEach(function (addr) {
      if (addr.family === 'IPv4' && !addr.internal) out.push(addr.address);
    });
  });
  return out;
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers',
    'Content-Type, serialNumber, checkCode, fileSize, printNow, ' +
    'levelingBeforePrint, flowCalibration, useMatlStation, gcodeToolCnt, ' +
    'materialMappings, firstLayerInspection, timeLapseVideo');
}

function sendJson(res, status, obj) {
  var body = JSON.stringify(obj);
  cors(res); // BEFORE writeHead — setHeader after writeHead throws and kills the bridge.
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function serveFile(req, res, urlPath) {
  var rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
  if (!rel) rel = 'index.html';
  var file = path.resolve(APP_DIR, rel);
  if (file !== APP_DIR && file.indexOf(APP_DIR + path.sep) !== 0) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  fs.stat(file, function (err, st) {
    if (err || !st.isFile()) {
      if (!err && st && st.isDirectory()) {
        var idx = path.join(file, 'index.html');
        fs.stat(idx, function (e2, st2) {
          if (e2 || !st2.isFile()) { res.writeHead(404); res.end('Not found'); return; }
          sendFile(res, idx);
        });
        return;
      }
      res.writeHead(404); res.end('Not found'); return;
    }
    sendFile(res, file);
  });
}

function sendFile(res, file) {
  var type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  fs.createReadStream(file).pipe(res);
}

function proxyToPrinter(req, res, printerIp, endpoint) {
  var body = [];
  req.on('data', function (chunk) { body.push(chunk); });
  req.on('end', function () {
    var data = Buffer.concat(body);
    var headers = {};
    FORWARD_HEADERS.forEach(function (h) {
      if (req.headers[h] !== undefined) headers[h] = req.headers[h];
    });
    /* The printer needs a Host it recognises; Node sets it from the URL. */
    var preq = http.request({
      host: printerIp, port: 8898, path: '/' + endpoint,
      method: 'POST', headers: headers, timeout: 30000
    }, function (pres) {
      var chunks = [];
      pres.on('data', function (c) { chunks.push(c); });
      pres.on('end', function () {
        var out = Buffer.concat(chunks);
        cors(res); // BEFORE writeHead — see sendJson.
        res.writeHead(pres.statusCode || 200, {
          'Content-Type': pres.headers['content-type'] || 'application/json; charset=utf-8',
          'Content-Length': out.length,
          'X-Muse-Forge-Bridge': VERSION
        });
        res.end(out);
        log('printer ' + endpoint + ' -> HTTP ' + (pres.statusCode || 200) + ' (' + out.length + ' bytes)');
      });
    });
    preq.on('timeout', function () {
      preq.destroy();
      sendJson(res, 504, { code: -1, message: 'Printer did not answer in time — check it is on and on the same Wi-Fi.' });
    });
    preq.on('error', function (e) {
      sendJson(res, 502, { code: -1, message: 'Could not reach the printer at ' + printerIp + ':8898 (' + (e.code || e.message) + '). Check the IP on the printer screen and that the printer and this PC are on the same Wi-Fi.' });
    });
    preq.end(data);
  });
}

function log(msg) {
  console.log('[muse-forge-bridge ' + new Date().toISOString() + '] ' + msg);
}

function handler(req, res) {
  var u;
  try { u = new URL(req.url, 'http://bridge'); } catch (e) { res.writeHead(400); res.end('Bad request'); return; }
  var p = u.pathname;

  if (req.method === 'OPTIONS') { cors(res); res.writeHead(204); res.end(); return; }

  if (p === '/bridge-status') {
    var ips = lanIps();
    var printerIp = PRINTER_IP || u.searchParams.get('printerIp') || '';
    var net = null;
    if (printerIp && ips.length) {
      net = ips.some(function (ip) { return sameNetwork(ip, printerIp); });
    }
    return sendJson(res, 200, {
      ok: true, service: 'muse-forge-bridge', version: VERSION,
      host: req.headers.host || ('localhost:' + PORT), lanIps: ips,
      printerIp: printerIp || null,
      sameNetwork: net,
      note: net === false
        ? 'The printer looks like it is on a different network from this bridge. Put the printer on the same Wi-Fi as this PC and the phone, then check the IP on the printer screen again.'
        : (net === true ? 'Printer and bridge look like the same network.' : 'No printer IP given yet — the app sends it with each call.')
    });
  }

  if (p === '/bridge-network-check') {
    var pip = u.searchParams.get('printerIp') || '';
    var ips2 = lanIps();
    var same = pip && ips2.length ? ips2.some(function (ip) { return sameNetwork(ip, pip); }) : null;
    return sendJson(res, 200, {
      ok: true, printerIp: pip || null, bridgeIps: ips2, sameNetwork: same,
      message: same === false
        ? 'Different network: the printer (' + pip + ') is not on the same Wi-Fi as this bridge (' + ips2.join(', ') + '). Put the printer on the same Wi-Fi as the phone and this PC, then read its IP from the printer screen again.'
        : (same === true ? 'Same network — the bridge should be able to reach the printer.' : 'Could not compare networks — no printer IP or no bridge address found.')
    });
  }

  if (p.indexOf('/assets/') === 0) {
    res.writeHead(302, { Location: LIVE_SITE + p });
    res.end();
    return;
  }

  var m = /^\/printer\/([^\/]+)\/([^\/]+)$/.exec(p);
  if (m) {
    var printerIp = m[1], endpoint = m[2];
    if (req.method !== 'POST') { sendJson(res, 405, { code: -1, message: 'Printer calls are POST only.' }); return; }
    if (!isPrivateIPv4(printerIp)) {
      sendJson(res, 403, { code: -1, message: 'Refused: that is not a private LAN address. The bridge only talks to printers on your own Wi-Fi.' });
      return;
    }
    if (!ALLOWED_ENDPOINTS[endpoint]) {
      sendJson(res, 404, { code: -1, message: 'Unknown printer endpoint: ' + endpoint });
      return;
    }
    return proxyToPrinter(req, res, printerIp, endpoint);
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end('Method not allowed'); return; }
  serveFile(req, res, p);
}

function createServer(opts) {
  opts = opts || {};
  var server = http.createServer(handler);
  server.appDir = APP_DIR;
  server.version = VERSION;
  return server;
}

function main() {
  var server = createServer();
  server.listen(PORT, '0.0.0.0', function () {
    var ips = lanIps();
    console.log('');
    console.log('Muse Forge bridge ' + VERSION + ' is running.');
    console.log('Open the app on your phone at:');
    if (ips.length) {
      ips.forEach(function (ip) { console.log('  http://' + ip + ':' + PORT + '/'); });
    } else {
      console.log('  http://<this-PC-IP>:' + PORT + '/   (could not list this PC addresses — run ipconfig)');
    }
    console.log('On this PC: http://localhost:' + PORT + '/');
    console.log('Printer calls go to http://<printer-ip>:8898 through this bridge.');
    if (PRINTER_IP) console.log('Printer pre-set to ' + PRINTER_IP + ' (the app can still change it).');
    console.log('LAN ONLY — never expose this to the internet. Close it (Ctrl+C) when you are done.');
    console.log('');
  });
  server.on('error', function (e) {
    if (e.code === 'EADDRINUSE') {
      console.error('Port ' + PORT + ' is already in use — is the bridge already running? Close the other one, or run with PORT=8888 node forge-bridge.js');
    } else {
      console.error('Bridge error: ' + (e.message || e));
    }
    process.exit(1);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

export { createServer, isPrivateIPv4, sameNetwork, lanIps, VERSION };
