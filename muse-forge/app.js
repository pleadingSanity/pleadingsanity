/* Muse Forge — phone app logic.
   Wizard: connect printer (hotspot) -> pick photo/model -> cloud makes the
   print file -> send straight to the printer over the hotspot -> print starts.
   Offline queue: every job and every message is stored durably (IndexedDB)
   and picked up when the AI / connection is live again, then rechecked.

   PRINTER TRANSPORT (Flashforge AD5X, stock firmware, community-documented
   in Parallel-7/flashforge-api-docs — HTTP REST API + Authentication):
   - LAN Only mode on the printer. Stock firmware exposes a plain HTTP JSON
     API on port 8898. Every request carries serialNumber + checkCode
     (8-char LAN code shown on the printer screen, on the LAN/Wi-Fi
     settings screen — NOT the Basic Info screen). Success = code: 0.
     HTTP is always 200, even on failure — read the code field, not the
     status. Code 1 = serial or check code wrong. Code -1 = bad params.
     Code -2 = LAN mode off. Code 2 = printer busy. Code 3 = file missing.
       POST /detail       -> status {serialNumber, checkCode} in JSON body
       POST /uploadGcode  -> multipart, file part named "gcodeFile",
                              auth as HEADERS (serialNumber, checkCode,
                              fileSize, printNow, levelingBeforePrint)
       POST /printGcode   -> start a stored file {fileName, levelingBeforePrint}
       POST /control      -> {payload: {cmd, args}} in the JSON body
   - THE PHONE CANNOT TALK TO THE PRINTER DIRECT FROM THE PUBLIC SITE.
     The public site is https; the printer is plain http on the LAN, and
     the browser blocks that (mixed content) and the printer sends no CORS
     headers. The ONLY working path is the local bridge
     (muse-forge/bridge/forge-bridge.js or .py): it serves this app over
     plain http on your Wi-Fi AND forwards the printer calls on the same
     origin. When this page was loaded through the bridge, printer calls
     go to /printer/<ip>/... (same origin). When it was loaded from the
     public https site, direct calls are blocked and the app says so.
   - SAME NETWORK RULE: the phone, the PC running the bridge, and the
     printer must all be on the SAME Wi-Fi. If the printer is on one
     network and the phone on another, the phone cannot reach it — no app
     can fix that. The bridge reports its own LAN addresses
     (/bridge-status) and the app warns when the printer looks like it is
     on a different network. Read the IP fresh from the printer screen
     each time — it changes when the printer joins a different Wi-Fi.
   - Firmware: Shane's AD5X runs 3.1.8-1.1.1 (Dec 2026) — newer than the
     3.1.6 in the old slicing checklist. Do not downgrade. On 3.1.5+ the
     API is closed in cloud mode after power-on, so LAN Only must be on.
   - No mDNS, no web UI, no Moonraker/OctoPrint on stock firmware.
   - Demo mode simulates the printer so the whole flow can be tried
     with no printer at all.
*/

(function () {
  'use strict';

  /* ---------------- config (owners update this via prompt to the AI) -------- */
  var DEFAULT_CFG = {
    cloudUrl: '',            // free cloud worker address, e.g. https://muse-forge-xxx.hf.space
    printerIp: '',           // e.g. 192.168.43.10 — read it fresh from the printer screen each time
    bridgeHost: '',          // e.g. 192.168.0.50:8787 — the PC running muse-forge/bridge (see bridge/README.md)
    printerId: 'flashforge-ad5x', // picked printer from printers.json — AD5X is Shane's, the default
    serialNumber: '',        // from the printer screen (LAN mode) — owners only
    checkCode: '',           // 8-char LAN code from the printer screen — owners only
    profile: 'ad5x-pla',
    demo: false
  };
  var CFG_KEY = 'museforge.cfg.v1';
  var cfg = loadCfg();

  // Only non-credential preferences may survive a reload. Older releases
  // stored the whole config, so loadCfg also rewrites any legacy record and
  // drops printer serial/check code and session-only demo mode immediately.
  function safeCfg(source) {
    source = source && typeof source === 'object' ? source : {};
    return Object.assign({}, DEFAULT_CFG, {
      cloudUrl: typeof source.cloudUrl === 'string' ? source.cloudUrl : DEFAULT_CFG.cloudUrl,
      printerIp: typeof source.printerIp === 'string' ? source.printerIp : DEFAULT_CFG.printerIp,
      bridgeHost: typeof source.bridgeHost === 'string' ? source.bridgeHost : DEFAULT_CFG.bridgeHost,
      printerId: typeof source.printerId === 'string' ? source.printerId : DEFAULT_CFG.printerId,
      profile: typeof source.profile === 'string' ? source.profile : DEFAULT_CFG.profile
    });
  }
  function loadCfg() {
    try {
      var raw = localStorage.getItem(CFG_KEY);
      if (raw) {
        var safe = safeCfg(JSON.parse(raw));
        try { localStorage.setItem(CFG_KEY, JSON.stringify(safe)); } catch (e) {}
        return safe;
      }
    } catch (e) { /* fresh start */ }
    return Object.assign({}, DEFAULT_CFG);
  }
  function saveCfg() {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(safeCfg(cfg))); } catch (e) {}
  }

  /* ---------------- input checks ------------------------------------------ */
  // Printer address: a bare IP or host name only — no scheme, path, port or
  // query — so the app can never be pointed at an unintended URL.
  function validHost(h) { return /^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/.test(h); }
  // Cloud worker address: https only (photos and messages are sent there).
  function validCloudUrl(u) {
    try { var x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password; } catch (e) { return false; }
  }
  function cloudBase() { return cfg.cloudUrl && validCloudUrl(cfg.cloudUrl) ? cfg.cloudUrl.replace(/\/$/, '') : ''; }
  // Turn a cloud file path into a usable URL: a plain "/path" gets the
  // cloud base in front; a full https URL is used as-is; anything else
  // (including protocol-relative "//...") is rejected, never fetched.
  function cloudFileUrl(p) {
    if (!p) return null;
    var s = String(p);
    if (s.indexOf('https://') === 0) return s;
    if (s.charAt(0) === '/' && s.charAt(1) !== '/') return cloudBase() + s;
    return null;
  }
  // A browser on https:// blocks plain-http calls to a printer on the LAN
  // (mixed content), and the printer sends no CORS headers. Say so plainly
  // instead of showing a bare "Failed to fetch" — and point at the bridge,
  // which is the only working path.
  function explainNetError(err) {
    var m = (err && err.message) || 'network error';
    if (location.protocol === 'https:' && /failed to fetch|networkerror|load failed/i.test(m)) {
      return 'the browser blocked the direct connection — this page is on https and the printer is plain http on your own Wi-Fi. That is a browser rule, not a fault with your printer. Open the app through the bridge on your PC instead — see the Bridge box on the Printer tab';
    }
    return m;
  }

  /* ---------------- bridge (local, makes Tier 1 actually work) ------------- */
  // A private LAN address? 10.x, 172.16-31.x, 192.168.x, localhost.
  function isPrivateHost(h) {
    if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h || '');
    if (!m) return false;
    var a = +m[1], b = +m[2];
    if ([+m[1], +m[2], +m[3], +m[4]].some(function (n) { return n < 0 || n > 255; })) return false;
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  // Bridge mode: this page was loaded over plain http from a private-LAN
  // address — i.e. from the bridge itself (muse-forge/bridge). Same origin
  // as the bridge, so printer calls go to /printer/<ip>/... and the bridge
  // forwards them. This is the ONLY mode in which a phone can send.
  function bridgeMode() {
    return location.protocol === 'http:' && isPrivateHost(location.hostname);
  }
  // Same-network check (a /24): do two IPs share the first three octets?
  // Home and hotspot networks are normally /24. Returns true/false, or
  // null when either side is not a plain IPv4 address.
  function sameSubnet(ipA, ipB) {
    function o(ip) {
      var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip || '');
      return m ? [m[1], m[2], m[3]] : null;
    }
    var a = o(ipA), b = o(ipB);
    if (!a || !b) return null;
    return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  }
  // Bridge address: a host, or host:port. No scheme, no path — the app
  // adds http:// itself, and only ever points at a private LAN address.
  function validBridgeHost(h) {
    var m = /^([A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?)(:(\d{1,5}))?$/.exec(h || '');
    if (!m) return false;
    if (m[4] && (+m[4] < 1 || +m[4] > 65535)) return false;
    return true;
  }
  function bridgeUrl() {
    if (!cfg.bridgeHost || !validBridgeHost(cfg.bridgeHost)) return '';
    return 'http://' + cfg.bridgeHost.replace(/\/$/, '');
  }

  /* ---------------- tiny DOM helpers -------------------------------------- */
  function $(id) { return document.getElementById(id); }
  function show(el) { el.hidden = false; }
  function hide(el) { el.hidden = true; }
  function setText(id, t) { var el = $(id); if (el) el.textContent = t; }

  /* ---------------- screens / wizard state -------------------------------- */
  var state = {
    screen: 'home',
    step: 1,
    copies: 1, // how many copies on one plate for the next print (1-6)
    printer: { found: false, ip: '', model: '', demo: false },
    photo: { dataUrl: '', name: '', type: '' },
    create: { mode: 'photo', baseMm: 0.8, depthMm: 2.2, voicePrompt: '', imageSource: '', addLogo: true, logoStyle: 'ps' },
    job: { id: '', fileName: '', size: '', estTime: '', gcodeUrl: '', status: '' }
  };

  function goScreen(name) {
    state.screen = name;
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    var el = $('screen-' + name);
    if (el) el.classList.add('active');
    window.scrollTo(0, 0);
  }
  function goStep(n) {
    state.step = n;
    document.querySelectorAll('.step').forEach(function (s) { s.classList.remove('active'); });
    var el = $('step-' + n);
    if (el) el.classList.add('active');
    document.querySelectorAll('#stepDots .dot').forEach(function (d) {
      var s = parseInt(d.getAttribute('data-step'), 10);
      d.classList.toggle('active', s === n);
      d.classList.toggle('done', s < n);
    });
    window.scrollTo(0, 0);
  }

  /* ---------------- online / offline -------------------------------------- */
  function refreshNet() {
    var on = navigator.onLine;
    $('netDot').classList.toggle('off', !on);
    setText('netLabel', on ? 'online' : 'offline');
    setText('cloudState', !on ? 'Offline — will queue' : (cloudBase() ? 'Address set' : 'Not set up yet'));
    if (on) Queue.sync();
  }

  /* Bridge box (Printer tab): what the app can see, in plain words. */
  function refreshBridge() {
    var status = $('bridgeStatus'); if (!status) return;
    var link = $('bridgeLink');
    var hostInput = $('bridgeHost');
    if (hostInput && !hostInput.value) hostInput.value = cfg.bridgeHost || '';
    if (bridgeMode()) {
      status.textContent = 'Bridge: ON — this app was opened through the bridge on your PC (' + location.host + '). "Find my printer" and "Send" go through the bridge to the printer. Check the printer is on the same Wi-Fi as this PC and the phone.';
      status.className = 'result ok';
      if (link) { link.hidden = true; }
      checkBridgeNetwork();
    } else if (bridgeUrl()) {
      status.textContent = 'Bridge: saved as ' + bridgeUrl() + '/ — but this page is on the public site (https), so the browser blocks the link. Open the bridge address on your phone instead (tap the link below).';
      status.className = 'result';
      if (link) { link.hidden = false; link.href = bridgeUrl() + '/'; link.textContent = 'Open the app through the bridge: ' + bridgeUrl() + '/'; }
    } else {
      status.textContent = 'Bridge: not set up yet. This page is on the public site (https) — your browser blocks the direct link to the printer. Run the bridge on your PC (muse-forge/bridge/README.md), then enter its address below.';
      status.className = 'result';
      if (link) { link.hidden = true; }
    }
  }
  /* Same-network check, through the bridge: is the printer on the same
     Wi-Fi as the bridge (and so as the phone)? Warns, never blocks — a
     routed network can still work — but a mismatch here is the usual
     reason "Find my printer" cannot see the printer at all. */
  function checkBridgeNetwork() {
    var ip = ($('printerIp') && $('printerIp').value.trim()) || cfg.printerIp || '';
    var note = $('bridgeNetwork');
    if (!note) return;
    if (!ip || !bridgeMode()) { note.textContent = ''; return; }
    fetch('/bridge-network-check?printerIp=' + encodeURIComponent(ip)).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.sameNetwork === false) {
        note.textContent = 'Different network: the printer (' + ip + ') is not on the same Wi-Fi as this bridge (' + (j.bridgeIps || []).join(', ') + '). Put the printer on the same Wi-Fi as the phone and this PC, then read its IP from the printer screen again.';
        note.className = 'result bad';
      } else if (j && j.sameNetwork === true) {
        note.textContent = 'Same network — the bridge should be able to reach the printer.';
        note.className = 'result ok';
      } else { note.textContent = ''; }
    }).catch(function () { note.textContent = ''; });
  }
  window.addEventListener('online', refreshNet);
  window.addEventListener('offline', refreshNet);

  /* ---------------- offline queue (IndexedDB, durable) --------------------- */
  var Queue = (function () {
    var DB = 'museforge', STORE = 'queue', db = null;
    function open() {
      return new Promise(function (res, rej) {
        if (db) return res(db);
        var req = indexedDB.open(DB, 2);
        req.onupgradeneeded = function () {
          var d = req.result;
          // The index belongs to the object store (IDBDatabase has no
          // createIndex). Get-or-create the store, then add the index if
          // it is missing — so a v1 database upgrades cleanly too.
          var store = d.objectStoreNames.contains(STORE)
            ? req.transaction.objectStore(STORE)
            : d.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
          if (!store.indexNames.contains('byStatus')) store.createIndex('byStatus', 'status', { unique: false });
          if (!d.objectStoreNames.contains('saved')) d.createObjectStore('saved', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('profiles')) d.createObjectStore('profiles', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv', { keyPath: 'key' });
        };
        req.onsuccess = function () { db = req.result; res(db); };
        req.onerror = function () { rej(req.error); };
      });
    }
    function add(item) {
      item.status = item.status || 'queued';
      item.createdAt = new Date().toISOString();
      item.attempts = 0;
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var tx = d.transaction(STORE, 'readwrite');
          var rq = tx.objectStore(STORE).add(item);
          rq.onsuccess = function () { res(rq.result); renderQueue(); };
          rq.onerror = function () { rej(rq.error); };
        });
      });
    }
    function all() {
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var rq = d.transaction(STORE, 'readonly').objectStore(STORE).getAll();
          rq.onsuccess = function () { res(rq.result || []); };
          rq.onerror = function () { rej(rq.error); };
        });
      });
    }
    function put(item) {
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var tx = d.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(item);
          tx.oncomplete = function () { res(); renderQueue(); };
          tx.onerror = function () { rej(tx.error); };
        });
      });
    }
    /* Pick up queued work when live again, then recheck it. */
    var inflight = {};
    function sync() {
      if (!navigator.onLine) return;
      all().then(function (items) {
        // 'sending' left over from a closed page is retried; ones running now are skipped.
        var pending = items.filter(function (i) {
          if (i.kind !== 'message' && i.kind !== 'print') return false;
          if (inflight[i.id]) return false;
          return i.status === 'queued' || i.status === 'failed' || i.status === 'sending';
        });
        pending.forEach(function (item) {
          inflight[item.id] = true;
          item.attempts += 1;
          item.status = 'sending';
          put(item);
          // Hand the item to the right worker: a print job goes to the
          // cloud, a message goes to the AI inbox. Both recheck on success.
          if (item.kind === 'message') {
            deliverMessage(item).then(function () {
              delete inflight[item.id];
              item.status = 'done'; item.doneAt = new Date().toISOString(); put(item);
            }).catch(function () {
              delete inflight[item.id];
              item.status = 'queued'; put(item);
            });
          } else if (item.kind === 'print') {
            Cloud.makePrintFile(item).then(function (out) {
              delete inflight[item.id];
              item.status = 'ready'; item.result = out; put(item);
              refreshQueueCount();
            }).catch(function () {
              delete inflight[item.id];
              item.status = 'queued'; put(item);
            });
          }
        });
      }).catch(function () { /* queue unavailable — jobs stay in memory only */ });
    }
    return { add: add, all: all, put: put, sync: sync };
  })();

  /* Messages for the AIs — stored durably, delivered when live.
     If the AI is out of data, the message is still here waiting for it. */
  function deliverMessage(item) {
    // The cloud worker / AI inbox endpoint. Until the owner sets one, the
    // message stays queued and is shown as "waiting for the AIs" — never
    // silently dropped, never faked as delivered.
    if (!cloudBase()) return Promise.reject(new Error('no cloud endpoint set'));
    return fetch(cloudBase() + '/inbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'message', text: item.text, at: item.createdAt })
    }).then(function (r) { if (!r.ok) throw new Error('inbox ' + r.status); });
  }

  function refreshQueueCount() {
    Queue.all().then(function (items) {
      var waiting = items.filter(function (i) { return i.status === 'queued' || i.status === 'sending' || i.status === 'ready'; }).length;
      setText('queueState', waiting + ' waiting');
      var resume = $('resumeBtn');
      if (waiting > 0) show(resume); else hide(resume);
    }).catch(function () { setText('queueState', 'unavailable'); });
  }

  function renderQueue() {
    Queue.all().then(function (items) {
      var list = $('queueList');
      list.innerHTML = '';
      var open = items.filter(function (i) { return i.status !== 'done'; });
      $('queueEmpty').hidden = open.length > 0;
      open.slice().reverse().forEach(function (it) {
        var li = document.createElement('li');
        var label = it.kind === 'message' ? 'Message for the AIs' : 'Print job';
        var body = it.kind === 'message' ? it.text : (it.fileName || it.name || 'print job');
        // Multiple copies, one job: the count shows here, and this is ONE
        // queue entry — not one entry per copy.
        var copies = it.copies || 1;
        if (it.kind !== 'message' && copies > 1) body += ' · ' + copies + ' copies on one plate';
        li.innerHTML = '<strong></strong><span></span><span class="q-meta"></span>';
        li.querySelector('strong').textContent = label + ' — ' + it.status + (it.kind !== 'message' && copies > 1 ? ' · ' + copies + ' copies' : '');
        li.querySelector('span:not(.q-meta)').textContent = body;
        li.querySelector('.q-meta').textContent = new Date(it.createdAt).toLocaleString() + (it.attempts ? ' · tried ' + it.attempts + '×' : '');
        list.appendChild(li);
      });
      refreshQueueCount();
    }).catch(function () {});
  }

  /* ---------------- printer transport (Flashforge AD5X, port 8898) ---------- */
  var Printer = (function () {
    /* Where printer calls go. Bridge mode (page loaded from the bridge
       over plain http on the LAN): same-origin /printer/<ip>/... and the
       bridge forwards to the printer — no mixed content, no CORS. Any
       other page (public https site): direct http://<ip>:8898, which the
       browser blocks — the app says so instead of pretending it works. */
    function base() {
      var ip = state.printer.ip || cfg.printerIp;
      if (bridgeMode()) return '/printer/' + ip;
      return 'http://' + ip + ':8898';
    }
    function body(extra) {
      return Object.assign({ serialNumber: cfg.serialNumber, checkCode: cfg.checkCode }, extra || {});
    }
    function post(path, data, isForm, extraHeaders) {
      if (state.printer.demo || cfg.demo) return demoPost(path, data);
      var url = base() + path;
      var opts = { method: 'POST' };
      if (isForm) {
        opts.body = data;
        /* FormData sets its own Content-Type (with the boundary) — never
           set it by hand. The auth headers go on the request itself. */
        if (extraHeaders) opts.headers = extraHeaders;
      } else { opts.headers = { 'Content-Type': 'application/json' }; opts.body = JSON.stringify(data); }
      return fetch(url, opts).then(function (r) {
        if (!r.ok) throw new Error('printer HTTP ' + r.status);
        return r.json();
      }).then(function (j) {
        if (j && typeof j.code !== 'undefined' && j.code !== 0) {
          /* Code 1 is the one Shane will hit if the serial or check code
             is wrong — say so in plain words, not just "code 1". */
          if (j.code === 1) throw new Error('printer code 1: the printer said the serial number or check code is wrong — re-check both on the printer screen (LAN/Wi-Fi settings screen, not Basic Info) and try again');
          if (j.code === -2) throw new Error('printer code -2: LAN Only mode is off on the printer — turn it on (Settings, Network) and try again');
          throw new Error('printer code ' + j.code + (j.message ? ': ' + j.message : ''));
        }
        return j;
      });
    }
    /* Demo printer: same calls, fake replies, so the flow can be tested
       with no physical printer. Clearly labelled everywhere as demo. */
    function demoPost(path) {
      return new Promise(function (res) {
        setTimeout(function () {
          if (path === '/detail') res({ code: 0, detail: { status: 'ready', nozzleTemp: 24, bedTemp: 22, model: 'AD5X (demo)' } });
          else if (path === '/uploadGcode') res({ code: 0 });
          else if (path === '/printGcode') res({ code: 0 });
          else res({ code: 0 });
        }, 500);
      });
    }
    function find(ip) {
      if (cfg.demo) { state.printer = { found: true, ip: 'demo', model: 'AD5X (demo)', demo: true }; return Promise.resolve(state.printer); }
      var target = ip || cfg.printerIp;
      if (!target) return Promise.reject(new Error('Enter the printer IP from its screen, or use demo mode.'));
      if (!validHost(target)) return Promise.reject(new Error('That does not look like an IP address or name — enter only the address, for example 192.168.43.10.'));
      state.printer = { found: false, ip: target, model: '', demo: false };
      return post('/detail', body()).then(function (j) {
        state.printer = { found: true, ip: target, model: 'AD5X', demo: false };
        return state.printer;
      });
    }
    /* /uploadGcode (community docs): auth goes in HEADERS, not the form
       body — serialNumber, checkCode, fileSize, printNow, levelingBeforePrint
       (lowercase "true"/"false"). The file is the only form part, named
       "gcodeFile". printNow is "false" here because this app uploads first
       and then starts the print with /printGcode (which does the levelling).
       The old code sent the auth as form fields and the file as "file" —
       the printer does not read auth from the form body, so that upload
       could not have worked on a real printer. */
    function uploadGcode(file) {
      if (state.printer.demo || cfg.demo) return demoPost('/uploadGcode');
      var fd = new FormData();
      fd.append('gcodeFile', file, file.name);
      return post('/uploadGcode', fd, true, {
        serialNumber: cfg.serialNumber,
        checkCode: cfg.checkCode,
        fileSize: String(file.size),
        printNow: 'false',
        levelingBeforePrint: 'false'
      });
    }
    function printGcode(fileName, leveling) {
      return post('/printGcode', body({ fileName: fileName, levelingBeforePrint: !!leveling }));
    }
    /* /control (community docs): the command goes in payload {cmd, args},
       not as a top-level "cmd" — a top-level cmd is ignored and the printer
       still answers Success, so the old shape silently did nothing. This
       function is not wired to any button yet; the shape is fixed now so
       it works when it is. */
    function control(cmd, args) {
      return post('/control', body({ payload: { cmd: cmd, args: args || {} } }));
    }
    /* File list on the printer (POST /gcodeList, community-documented).
       The exact response shape is NOT yet proven on the AD5X — the code
       accepts files / gcodeList / list / detail.files, and says plainly
       if the printer answers in a shape it does not recognise. Demo
       mode returns three sample files so the library can be tried. */
    function listFiles() {
      if (state.printer.demo || cfg.demo) return Promise.resolve([
        { name: 'muse-forge-litho-demo.gcode', size: '1.2 MB', status: 'ready' },
        { name: 'cooper-pug.gcode', size: '860 KB', status: 'ready' },
        { name: 'ps-badge.gcode', size: '410 KB', status: 'ready' }
      ]);
      return post('/gcodeList', body()).then(function (j) {
        var list = (j && (j.files || j.gcodeList || j.list || (j.detail && j.detail.files))) || null;
        if (!list || !list.length) throw new Error('printer answered but the file-list format was not recognised — needs a real AD5X test');
        return list.map(function (f) {
          if (typeof f === 'string') return { name: f, size: '', status: 'on printer' };
          return { name: f.fileName || f.name || 'unknown file', size: f.size ? String(f.size) : '', status: f.status || 'on printer' };
        });
      });
    }
    return { find: find, uploadGcode: uploadGcode, printGcode: printGcode, control: control, listFiles: listFiles };
  })();

  /* Test hook (opt-in, invisible in normal use): when the page sets
     window.__MUSE_FORGE_TEST__ before this script runs, expose the
     Printer transport so the bridge test can drive the real code. */
  if (typeof window !== 'undefined' && window.__MUSE_FORGE_TEST__) {
    window.__MUSE_FORGE_TEST__.Printer = Printer;
    window.__MUSE_FORGE_TEST__.bridgeMode = bridgeMode;
    window.__MUSE_FORGE_TEST__.sameSubnet = sameSubnet;
  }

  /* ---------------- printer picker (33 printers, printers.json) --------- */
  /* The picker is honest: it shows exactly what each printer needs and
     whether the phone can send to it direct. Only the Flashforge 8898
     family is actually wired to send in this app — for every other
     printer the app says so plainly and never fakes a connection. The
     AD5X stays the default (Shane's printer) and its flow is untouched.
     Tier 1 = phone link on the same Wi-Fi. Tier 2 = cloud only, needs
     an account. Tier 3 = USB/SD only, needs an OctoPrint host. */
  var PRINTERS = [];
  var selectedPrinter = null;
  var FF_FAMILY = ['flashforge-ad5x', 'flashforge-adventurer-5m', 'flashforge-creator-5'];
  var TIER_LABEL = {
    1: 'Tier 1 — Phone link, same Wi-Fi',
    2: 'Tier 2 — Cloud only, needs an account',
    3: 'Tier 3 — USB/SD only, needs an OctoPrint host'
  };
  function printerById(id) {
    for (var i = 0; i < PRINTERS.length; i++) if (PRINTERS[i].id === id) return PRINTERS[i];
    return null;
  }
  function loadPrinters() {
    return fetch('printers.json').then(function (r) { if (!r.ok) throw new Error('printers ' + r.status); return r.json(); })
      .then(function (j) {
        PRINTERS = j.printers || [];
        var brandSel = $('printerBrand'), modelSel = $('printerModel');
        if (!brandSel || !modelSel) return;
        var brands = [];
        PRINTERS.forEach(function (p) { if (brands.indexOf(p.brand) === -1) brands.push(p.brand); });
        brandSel.innerHTML = '';
        brands.forEach(function (b) {
          var o = document.createElement('option'); o.value = b; o.textContent = b; brandSel.appendChild(o);
        });
        var def = printerById(cfg.printerId) || printerById('flashforge-ad5x') || PRINTERS[0];
        if (def) {
          brandSel.value = def.brand;
          fillModels(def.brand, def.id);
        }
        brandSel.addEventListener('change', function () { fillModels(brandSel.value, null); });
        modelSel.addEventListener('change', function () { selectPrinter(modelSel.value); });
      })
      .catch(function () {
        // Picker data missing: keep the AD5X flow working exactly as before.
        var card = $('printerDetail');
        if (card) {
          show(card);
          setText('pdName', 'Flashforge AD5X');
          setText('pdTier', 'Tier 1 — Phone link, same Wi-Fi');
          setText('pdProtocol', 'HTTP REST API on port 8898, LAN Only mode');
          setText('pdNeeds', 'What the app needs: IP address + serial number + 8-character check code (from the printer screen in LAN mode)');
          setText('pdNotes', 'Printer list could not load — the AD5X flow below still works.');
          setText('pdDirect', 'This printer sends straight from your phone over your hotspot — no account, no PC.');
        }
      });
  }
  function fillModels(brand, pickId) {
    var modelSel = $('printerModel');
    if (!modelSel) return;
    modelSel.innerHTML = '';
    var first = null;
    PRINTERS.forEach(function (p) {
      if (p.brand !== brand) return;
      var o = document.createElement('option'); o.value = p.id; o.textContent = p.model; modelSel.appendChild(o);
      if (!first) first = p.id;
    });
    selectPrinter(pickId || first);
  }
  function selectPrinter(id) {
    var p = printerById(id);
    if (!p) return;
    selectedPrinter = p;
    cfg.printerId = p.id; saveCfg();
    var modelSel = $('printerModel'); if (modelSel) modelSel.value = p.id;
    renderPrinterDetail(p);
    renderConnectSteps(p);
  }
  function renderPrinterDetail(p) {
    var card = $('printerDetail'); if (!card) return;
    show(card);
    setText('pdName', p.brand + ' ' + p.model);
    var tier = $('pdTier');
    tier.textContent = TIER_LABEL[p.tier] || ('Tier ' + p.tier);
    tier.className = 'tier-badge tier-' + p.tier;
    setText('pdProtocol', p.protocol || '');
    setText('pdUpload', p.upload || '');
    setText('pdNeeds', 'What the app needs: ' + (p.needs_label || '—'));
    setText('pdNotes', p.notes || '');
    var direct = $('pdDirect');
    if (p.tier === 3) {
      direct.textContent = 'Honest answer: your phone cannot send to this printer direct. It only takes USB / SD — or add an OctoPrint host (a Pi or PC) and pick that instead. This app will not pretend otherwise.';
    } else if (p.tier === 2) {
      direct.textContent = 'Honest answer: your phone cannot send to this printer direct — it only works through the maker\u2019s cloud, with an account and internet. This app does not send through vendor clouds yet, so it will not pretend it can.';
    } else if (FF_FAMILY.indexOf(p.id) === -1) {
      direct.textContent = 'Honest answer: this printer can link to a phone on the same Wi-Fi, but direct send for it is not wired into this app yet — only the Flashforge AD5X family sends from here today. You can still make the print file here (sliced for the AD5X) and send it from the printer\u2019s own app, or save it from your library.';
    } else if (bridgeMode()) {
      direct.textContent = 'You are opening the app through the bridge on your PC — this sends straight from your phone to the printer over your own Wi-Fi, no account, no PC app needed. That is the flow below.';
    } else {
      direct.textContent = 'This page is on the public site (https) — your browser blocks the direct link to the printer, so "Find my printer" cannot work from here. To send from your phone, open the app through the bridge on your PC (see the Bridge box below) — that is the flow that works.';
    }
    var src = $('pdSource');
    if (src) { src.href = p.source || '#'; }
    // Keep the home status honest about which printer is picked.
    if (!state.printer.found) setText('printerState', p.brand + ' ' + p.model + (FF_FAMILY.indexOf(p.id) === -1 ? ' — picked' : ''));
  }
  function renderConnectSteps(p) {
    var ol = $('connectSteps'); if (!ol) return;
    var intro = $('connectIntro');
    if (FF_FAMILY.indexOf(p.id) !== -1) {
      if (intro) intro.textContent = 'Your Flashforge joins the same Wi-Fi as your phone and your PC (hotspot or home Wi-Fi), then this app talks to it through the bridge on your PC. Nothing goes through the internet to print.';
      ol.innerHTML = '<li>Run the bridge on your PC (muse-forge/bridge/README.md) and open the app from it on your phone — the Bridge box below says when it is live.</li><li>Put the printer on the SAME Wi-Fi as the phone and the PC (phone hotspot at 2.4 GHz, or home Wi-Fi — 5 GHz hotspots drop on this printer).</li><li>On the printer screen: <strong>Settings → Wi-Fi</strong>, pick that network, enter the password.</li><li>Switch the printer to <strong>LAN Only</strong> mode, and note the IP address, the serial number and the 8-character check code from its screen — the check code is on the LAN/Wi-Fi settings screen, not Basic Info.</li><li>Wait for the printer to show a Wi-Fi / IP address, then tap below.</li>';
      return;
    }
    if (intro) intro.textContent = 'How the ' + p.brand + ' ' + p.model + ' connects — straight from the printer list, nothing guessed.';
    var steps = [];
    if (p.tier === 3) {
      steps = [
        'This printer has no phone link stock — it prints from USB or an SD card.',
        'To link it to a phone, add an OctoPrint host (a Raspberry Pi or a PC) between the printer and your Wi-Fi, then pick \u201cAny USB/SD-only printer (via OctoPrint host)\u201d in the list above.',
        'Or save the file from your print library and copy it to USB / SD the usual way.'
      ];
    } else if (p.tier === 2) {
      steps = [
        'This printer only works through the maker\u2019s cloud — make an account in their app first (' + (p.needs_label || 'account needed') + ').',
        'Bind the printer to that account in their app, on the same Wi-Fi.',
        'This app does not send through vendor clouds yet, so make the print file here and send it from the maker\u2019s app — or pick a Tier 1 printer for direct phone send.'
      ];
    } else {
      steps = [
        'Put the printer on the same Wi-Fi as your phone (hotspot or home Wi-Fi).',
        'What the app needs: ' + (p.needs_label || 'its IP address') + '.',
        'Connection: ' + (p.protocol || '') + '.',
        'Direct send for this model is not wired into this app yet — only the Flashforge AD5X family sends from here today. Make the file here, then send it from the printer\u2019s own app.'
      ];
    }
    ol.innerHTML = '';
    steps.forEach(function (s) { var li = document.createElement('li'); li.textContent = s; ol.appendChild(li); });
  }

  /* ---------------- multiple copies: one job, N copies on one plate ------ */
  /* Shane: "duplicate or double them so people can print multiple at same
     print". The picker sets how many copies of the print go on the build
     plate at once. The cloud arranges them side by side and one slice
     prints them all — one job, not N jobs. If the copies do not fit at
     the chosen size, the cloud makes the most that fit and says so. */
  var COPIES_CHOICES = [1, 2, 3, 4, 6];
  function copiesLabel(n) {
    return n <= 1 ? '1 copy — one plate, one print.'
      : n + ' copies on one plate — one print job makes them all, side by side.';
  }
  function setCopies(n) {
    n = Math.max(1, Math.min(6, Math.floor(n) || 1));
    state.copies = n;
    document.querySelectorAll('#copiesRow .copies-btn[data-copies]').forEach(function (b) {
      b.classList.toggle('picked', parseInt(b.getAttribute('data-copies'), 10) === n);
    });
    setText('copiesNote', copiesLabel(n));
  }
  function bindCopies() {
    document.querySelectorAll('#copiesRow .copies-btn[data-copies]').forEach(function (b) {
      b.addEventListener('click', function () { setCopies(parseInt(b.getAttribute('data-copies'), 10)); });
    });
    var dup = $('dupCopiesBtn');
    if (dup) dup.addEventListener('click', function () {
      // Duplicate: double the copies, capped at 6 (1→2, 2→4, 3→6, 4→6, 6 stays 6).
      var next = state.copies >= 6 ? 6 : Math.min(6, state.copies * 2);
      setCopies(next);
      setText('copiesNote', next === state.copies && state.copies === 6
        ? '6 copies — the most on one plate. That is the cap, so nothing gets crowded.'
        : 'Duplicated — ' + copiesLabel(next));
    });
    setCopies(state.copies);
  }

  /* ---------------- cloud (photo -> 3D file -> sliced G-code) --------------- */
  /* The phone decodes the photo in its own browser (canvas) and sends only
     the brightness grid — so the cloud worker needs no image library and
     no GPU. The worker builds the lithophane STL and slices it for the
     AD5X (headless OrcaSlicer). See /cloud/worker.js and docs/. */
  function photoToGrid(dataUrl, maxSide) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, (maxSide || 120) / Math.max(img.width, img.height));
        var w = Math.max(2, Math.round(img.width * scale));
        var h = Math.max(2, Math.round(img.height * scale));
        var canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        var data = ctx.getImageData(0, 0, w, h).data;
        var grid = [];
        for (var y = 0; y < h; y++) {
          var row = [];
          for (var x = 0; x < w; x++) {
            var i = (y * w + x) * 4;
            // Luminance, 0 (black) .. 1 (white).
            row.push(Math.round(((0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255) * 1000) / 1000);
          }
          grid.push(row);
        }
        resolve(grid);
      };
      img.onerror = function () { reject(new Error('could not read that photo')); };
      img.src = dataUrl;
    });
  }

  var Cloud = (function () {
    function makePrintFile(job) {
      if (!cloudBase()) return Promise.reject(new Error('No cloud worker set yet — job queued.'));
      return photoToGrid(job.photoDataUrl, 120).then(function (grid) {
        return fetch(cloudBase() + '/make', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ grid: grid, size: job.size || 'medium', material: job.material || 'pla', profile: cfg.profile, baseMm: job.baseMm || 0.8, depthMm: job.depthMm || 2.2, addLogo: !!job.addLogo, logoStyle: job.logoStyle || 'ps', copies: job.copies || 1, settings: job.settings || null })
        }).then(function (r) { if (!r.ok) throw new Error('cloud ' + r.status); return r.json(); });
      });
    }
    return { makePrintFile: makePrintFile };
  })();

  /* ---------------- create your own: lithophane preview ------------------- */
  /* Draw the brightness grid as a grey preview: bright = thin (light),
     dark = thick. This is what the finished print looks like held to light. */
  function renderLithoPreview() {
    var canvas = $('lithoPreview');
    if (!canvas || !state.photo.dataUrl) return;
    photoToGrid(state.photo.dataUrl, 120).then(function (grid) {
      var ctx = canvas.getContext('2d');
      var rows = grid.length, cols = grid[0].length;
      canvas.width = cols; canvas.height = rows;
      var img = ctx.createImageData(cols, rows);
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var i = (y * cols + x) * 4;
          var v = Math.round(grid[y][x] * 255);
          img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      show($('lithoBox'));
    }).catch(function () { /* preview unavailable — the cloud still makes the file */ });
  }

  /* Thickness sliders — carried into the cloud /make request. */
  function bindThickness() {
    var base = $('baseRange'), depth = $('depthRange');
    if (!base || !depth) return;
    base.addEventListener('input', function () {
      state.create.baseMm = parseFloat(base.value);
      setText('baseVal', state.create.baseMm.toFixed(1) + ' mm');
    });
    depth.addEventListener('input', function () {
      state.create.depthMm = parseFloat(depth.value);
      setText('depthVal', state.create.depthMm.toFixed(1) + ' mm');
    });
  }

  /* ---------------- speak to create an image ------------------------------ */
  /* Voice: free Web Speech API in the browser (Chrome/Edge on Android).
     No cost, no key, nothing leaves the phone except the speech itself,
     which the browser sends to its own speech service. If the browser
     does not support it, the user types the description instead. */
  var recog = null, listening = false;
  function speechSupported() {
    return ('SpeechRecognition' in window) || ('webkitSpeechRecognition' in window);
  }
  function bindVoice() {
    var mic = $('micBtn'), promptEl = $('voicePrompt'), micState = $('micState');
    if (!mic) return;
    if (!speechSupported()) {
      micState.textContent = 'Voice input is not supported in this browser — it needs Chrome or Edge. Type your description in the box instead, it works the same.';
      mic.disabled = true;
      return;
    }
    mic.addEventListener('click', function () {
      if (listening && recog) { recog.stop(); return; }
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      recog = new SR();
      recog.lang = 'en-GB';
      recog.interimResults = true;
      recog.maxAlternatives = 1;
      micState.textContent = 'Listening… speak now. Tap the microphone again to stop.';
      mic.classList.add('listening');
      mic.textContent = '⏹ Stop listening';
      listening = true;
      recog.onresult = function (ev) {
        var text = '';
        for (var i = 0; i < ev.results.length; i++) text += ev.results[i][0].transcript;
        promptEl.value = text;
        state.create.voicePrompt = text;
      };
      recog.onerror = function (ev) {
        micState.textContent = 'Could not hear that (' + (ev.error || 'microphone error') + '). Check the microphone permission, or type the description instead.';
        stopMic();
      };
      recog.onend = function () { stopMic(); };
      try { recog.start(); } catch (e) { stopMic(); micState.textContent = 'Microphone did not start. Type the description instead.'; }
    });
    function stopMic() {
      listening = false;
      mic.classList.remove('listening');
      mic.textContent = '🎙️ Tap to speak';
      if (micState.textContent.indexOf('Listening') === 0) micState.textContent = 'Heard it. Check the description below, fix it if it is wrong, then tap "Create the image".';
    }
  }

  /* Text-to-image: free Pollinations service, no account, no key.
     It has limits and can be busy — if it fails, the user picks a photo
     instead. The generated image is only used to make the print. */
  function bindImageGen() {
    var btn = $('genImageBtn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var prompt = ($('voicePrompt').value || '').trim();
      var out = $('genResult');
      if (!prompt) { out.className = 'result bad'; out.textContent = 'Say or type a description first — for example, "a pug sitting down".'; return; }
      state.create.voicePrompt = prompt;
      out.className = 'result'; out.textContent = 'Creating your image… (free image service, this can take a few seconds.)';
      btn.disabled = true;
      var seed = Math.floor(Math.random() * 100000);
      var url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt + ', clean simple subject, plain background, high contrast, suitable for a 3D lithophane print') + '?width=512&height=512&seed=' + seed + '&nologo=true&safe=true&model=flux';
      var img = new Image();
      var timer = setTimeout(function () { img.onload = null; img.onerror(); }, 45000);
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        clearTimeout(timer);
        var canvas = document.createElement('canvas');
        canvas.width = 512; canvas.height = 512;
        canvas.getContext('2d').drawImage(img, 0, 0, 512, 512);
        var dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        state.photo = { dataUrl: dataUrl, name: 'muse-forge-spoken-image.jpg', type: 'image/jpeg' };
        state.create.imageSource = 'voice';
        $('genPreview').src = dataUrl;
        show($('genPreviewWrap'));
        out.className = 'result ok';
        out.textContent = 'Image created. Check it above — if you like it, carry on to make the print file.';
        btn.disabled = false;
        renderLithoPreview();
        $('toStep3').disabled = false;
      };
      img.onerror = function () {
        clearTimeout(timer);
        out.className = 'result bad';
        out.textContent = 'The free image service did not answer. It has limits and can be busy — wait a moment and try again, or pick a photo instead (step 2, "From an image").';
        btn.disabled = false;
      };
      img.src = url;
    });
  }

  /* ---------------- wizard wiring ----------------------------------------- */
  $('startWizardBtn').addEventListener('click', function () { goScreen('wizard'); goStep(1); refreshBridge(); });
  $('resumeBtn').addEventListener('click', function () { goScreen('queue'); });
  $('queueLink').addEventListener('click', function () { goScreen('queue'); renderQueue(); });
  $('howLink').addEventListener('click', function () { goScreen('how'); });
  $('queueBackBtn').addEventListener('click', function () { goScreen('home'); });
  $('howBackBtn').addEventListener('click', function () { goScreen('home'); });
  $('ownerBackBtn').addEventListener('click', function () { goScreen('home'); });
  $('wizardBack').addEventListener('click', function () {
    if (state.step > 1) goStep(state.step - 1); else goScreen('home');
  });
  $('ownerBtn').addEventListener('click', function () {
    $('cfgCloud').value = cfg.cloudUrl || '';
    $('cfgPrinter').value = cfg.printerIp || '';
    $('cfgBridge').value = cfg.bridgeHost || '';
    $('cfgProfile').value = cfg.profile;
    $('cfgDemo').checked = !!cfg.demo;
    goScreen('owner');
  });
  $('saveCfgBtn').addEventListener('click', function () {
    var cloud = $('cfgCloud').value.trim();
    var pip = $('cfgPrinter').value.trim();
    var bridge = $('cfgBridge').value.trim();
    var res = $('cfgResult');
    if (cloud && !validCloudUrl(cloud)) { res.className = 'result bad'; res.textContent = 'Not saved: the cloud worker address must start with https:// (photos and messages are sent there).'; return; }
    if (pip && !validHost(pip)) { res.className = 'result bad'; res.textContent = 'Not saved: the printer address must be just an IP or name, for example 192.168.43.10.'; return; }
    if (bridge && !validBridgeHost(bridge)) { res.className = 'result bad'; res.textContent = 'Not saved: the bridge address must be just a host, or host:port — for example 192.168.0.50:8787. No http://, no path.'; return; }
    cfg.cloudUrl = cloud;
    cfg.printerIp = pip;
    cfg.bridgeHost = bridge;
    cfg.profile = $('cfgProfile').value;
    cfg.demo = $('cfgDemo').checked;
    saveCfg();
    res.textContent = 'Saved. The app will use these on next load.';
    res.className = 'result ok';
    refreshNet();
    refreshBridge();
    refreshQueueCount();
  });

  /* Bridge box wiring (Printer tab). */
  $('saveBridgeBtn').addEventListener('click', function () {
    var v = ($('bridgeHost').value || '').trim();
    var out = $('bridgeCheckResult');
    if (v && !validBridgeHost(v)) { out.className = 'result bad'; out.textContent = 'That bridge address does not look right — just a host, or host:port, for example 192.168.0.50:8787. No http://, no path.'; return; }
    cfg.bridgeHost = v; saveCfg(); refreshBridge();
    out.className = 'result ok'; out.textContent = v ? 'Bridge address saved: ' + bridgeUrl() + '/ — open that on your phone.' : 'Bridge address cleared.';
  });
  $('checkBridgeBtn').addEventListener('click', function () {
    var out = $('bridgeCheckResult');
    var url = bridgeMode() ? '/bridge-status' : (bridgeUrl() ? bridgeUrl() + '/bridge-status' : '');
    if (!url) { out.className = 'result bad'; out.textContent = 'No bridge address saved yet — run the bridge on your PC, then enter its address above and save it.'; return; }
    out.className = 'result'; out.textContent = 'Checking the bridge…';
    fetch(url).then(function (r) { if (!r.ok) throw new Error('bridge HTTP ' + r.status); return r.json(); }).then(function (j) {
      if (j && j.ok) {
        out.className = 'result ok';
        out.textContent = bridgeMode()
          ? 'Bridge is up (version ' + (j.version || '?') + '). You are already opening the app through it — this bridge is on: ' + (j.lanIps || []).join(', ') + '.'
          : 'Bridge is up (version ' + (j.version || '?') + '). Open ' + bridgeUrl() + '/ on your phone — that is the app through the bridge.';
        refreshBridge();
      } else { throw new Error('bridge did not answer properly'); }
    }).catch(function (err) {
      out.className = 'result bad';
      out.textContent = 'Could not reach the bridge (' + explainNetError(err) + '). If this page is on the public site, the browser blocks it — open the bridge address on your phone instead.';
    });
  });

  /* Step 1 — find printer.
     Only the Flashforge 8898 family is wired to send in this app. For
     any other picked printer the app says so plainly and never fakes a
     connection — the user can still carry on and make the file. */
  $('findPrinterBtn').addEventListener('click', function () {
    var ip = $('printerIp').value.trim();
    var out = $('findResult');
    var p = selectedPrinter;
    if (p && FF_FAMILY.indexOf(p.id) === -1) {
      out.className = 'result bad';
      out.textContent = p.tier === 3
        ? 'This printer cannot link to a phone direct — USB/SD only (or an OctoPrint host). Nothing to find. Use “Continue to create” below to make the file, then copy it to USB/SD.'
        : p.tier === 2
          ? 'This printer only works through the maker\u2019s cloud with an account — this app cannot find it direct. Use “Continue to create” below to make the file, then send it from the maker\u2019s app.'
          : 'Direct send for the ' + p.brand + ' ' + p.model + ' is not wired into this app yet — only the Flashforge AD5X family sends from here. Use “Continue to create” below to make the file, then send it from the printer\u2019s own app.';
      show($('continueWithoutBtn'));
      $('toStep2').disabled = true;
      return;
    }
    hide($('continueWithoutBtn'));
    // Serial number and check code stay on this phone only (never sent anywhere but the printer).
    // The printer needs them on every request — without them it answers with an error, so
    // ask for them here instead of failing mysteriously at "Find my printer".
    var serialEl = $('printerSerial'), codeEl = $('printerCode');
    if (serialEl) cfg.serialNumber = serialEl.value.trim();
    if (codeEl) cfg.checkCode = codeEl.value.trim();
    saveCfg();
    if (!cfg.serialNumber || !cfg.checkCode) {
      out.className = 'result bad';
      out.textContent = 'Enter the serial number and the 8-character check code from the printer screen first — the printer needs them on every request, and "Find my printer" cannot work without them.';
      $('toStep2').disabled = true;
      return;
    }
    out.className = 'result'; out.textContent = 'Looking for your printer…';
    Printer.find(ip).then(function (p) {
      out.className = 'result ok';
      out.textContent = p.demo
        ? 'Demo printer ready. (No real printer — the flow will be simulated.)'
        : 'Found your AD5X at ' + p.ip + '. You are on the same hotspot network.';
      setText('printerState', p.demo ? 'Demo printer' : 'Connected — ' + p.ip);
      setText('hotspotState', p.demo ? 'Demo' : 'Same network ✓');
      $('toStep2').disabled = false;
    }).catch(function (err) {
      out.className = 'result bad';
      out.textContent = 'Could not reach the printer. Check: the printer and the phone are on the SAME Wi-Fi (if they are on different networks the phone cannot reach it at all), the hotspot is 2.4 GHz, the printer joined it, the IP matches its screen, the serial number and check code are right, and LAN Only mode is on. (' + explainNetError(err) + ')';
      $('toStep2').disabled = true;
    });
  });
  $('demoPrinterBtn').addEventListener('click', function () {
    // Demo mode is session-only: it never saves to the owner settings, so
    // the next load goes back to the real printer (or no printer), never
    // a stuck demo.
    state.printer = { found: true, ip: 'demo', model: 'AD5X (demo)', demo: true };
    $('findResult').className = 'result ok';
    $('findResult').textContent = 'Demo mode on. The flow will be simulated with no real printer.';
    setText('printerState', 'Demo printer');
    setText('hotspotState', 'Demo');
    $('toStep2').disabled = false;
  });
  /* Test print — the ready-sliced P.S Phone & iPad Stand
     (muse-forge/ps-phone-ipad-stand.gcode, sliced for the AD5X: 0.32 mm
     layers, lightning infill, PLA 220/60 C, about 3 h 45 m, about 100 g).
     Fetches the file from the same origin (works through the bridge and
     on the live site), uploads it with uploadGcode() and starts it with
     printGcode(..., true) so the printer levels first. Honest wording:
     the printer accepting the command is not proof the print started —
     the user must check the printer screen. */
  $('sendTestPrintBtn').addEventListener('click', function () {
    var out = $('testPrintResult');
    if (!state.printer.found) {
      out.className = 'result bad';
      out.textContent = 'Find your printer first (above) — the test print needs the printer connected, with the serial number and check code entered.';
      return;
    }
    if (state.printer.demo) {
      out.className = 'result ok';
      out.textContent = 'Demo mode: the test print would send here on a real printer. (No real printer — nothing was sent.)';
      return;
    }
    out.className = 'result'; out.textContent = 'Getting the ready-sliced stand file…';
    fetch('ps-phone-ipad-stand.gcode').then(function (res) {
      if (!res.ok) throw new Error('the stand file could not be loaded (' + res.status + ') — the app files may not have deployed yet');
      return res.blob();
    }).then(function (blob) {
      var file = new File([blob], 'ps-phone-ipad-stand.gcode', { type: 'application/octet-stream' });
      out.textContent = 'Sending the stand to your printer… (about 2.6 MB — this takes a moment on Wi-Fi)';
      return Printer.uploadGcode(file);
    }).then(function () {
      return Printer.printGcode('ps-phone-ipad-stand.gcode', true);
    }).then(function () {
      out.className = 'result ok';
      out.textContent = 'The printer accepted the print command. Check the printer screen to confirm it has started — if it has not started within a minute, the printer screen will say why.';
    }).catch(function (err) {
      out.className = 'result bad';
      out.textContent = 'The test print did not send: ' + explainNetError(err);
    });
  });
  $('continueWithoutBtn').addEventListener('click', function () {
    var p = selectedPrinter;
    if (p) {
      state.printer = { found: false, ip: '', model: p.brand + ' ' + p.model, demo: false, noDirectSend: true };
      setText('printerState', p.brand + ' ' + p.model + ' — no direct send yet');
      setText('hotspotState', 'Not connected');
      var out = $('findResult');
      out.className = 'result ok';
      out.textContent = 'Picked: ' + p.brand + ' ' + p.model + '. You can make the print file — it is sliced for the Flashforge AD5X, so download it from Saved and slice it for your printer if needed.';
    }
    $('toStep2').disabled = false;
  });
  $('toStep2').addEventListener('click', function () { goStep(2); });

  /* Step 2 — pick photo */
  $('photoInput').addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (!f) { $('toStep3').disabled = true; return; }
    var reader = new FileReader();
    reader.onload = function () {
      state.photo = { dataUrl: reader.result, name: f.name, type: f.type };
      state.create.imageSource = 'photo';
      $('photoPreview').src = reader.result;
      show($('photoPreviewWrap'));
      renderLithoPreview();
      $('toStep3').disabled = false;
    };
    reader.readAsDataURL(f);
  });
  $('toStep3').addEventListener('click', function () { goStep(3); });

  /* Step 3 — cloud makes the file */
  function setJob(li, cls) { var el = document.querySelector('#makeJobs li[data-job="' + li + '"]'); if (el) el.className = cls; }
  $('makeBtn').addEventListener('click', function () {
    var out = $('makeResult');
    var bar = $('makeBar');
    function progress(p) { bar.style.width = p + '%'; }
    if (!state.photo.dataUrl) { out.className = 'result bad'; out.textContent = 'Pick a photo first (step 2).'; return; }
    out.className = 'result'; out.textContent = '';
    progress(5); setJob('upload', 'doing');
    var job = {
      kind: 'print', name: state.photo.name,
      size: $('sizeSelect').value, material: $('materialSelect').value,
      photoName: state.photo.name, photoDataUrl: state.photo.dataUrl,
      baseMm: state.create.baseMm, depthMm: state.create.depthMm,
      copies: state.copies || 1,
      source: state.create.imageSource || state.create.mode,
      addLogo: state.create.addLogo, logoStyle: state.create.logoStyle,
      settings: Object.assign({}, profile)
    };
    if (!navigator.onLine || !cloudBase()) {
      // Offline or no cloud yet: queue it durably. It runs when live.
      Queue.add(Object.assign({}, job, { photoBlob: null, photoDataUrl: state.photo.dataUrl })).then(function () {
        setJob('upload', 'failed');
        out.className = 'result';
        out.textContent = !navigator.onLine
          ? 'You are offline — the job is saved in your queue. It will run in the background when you are live again, and everything will be rechecked.'
          : 'No cloud worker set yet (owner setting). The job is saved in your queue — it will run once the owner sets the cloud address.';
        progress(0);
        refreshQueueCount();
      });
      return;
    }
    Cloud.makePrintFile(job).then(function (res) {
      progress(100);
      ['upload', 'convert', 'slice', 'ready'].forEach(function (j) { setJob(j, 'done'); });
      var copiesMade = res.copies || job.copies || 1;
      state.job = { fileName: res.fileName || 'muse-forge-print.gcode', size: res.size || '', estTime: res.estTime || '', gcodeUrl: (res.gcodeUrl && cloudBase() && String(res.gcodeUrl).charAt(0) === '/' && String(res.gcodeUrl).charAt(1) !== '/') ? cloudBase() + res.gcodeUrl : '', status: 'ready', copies: copiesMade, copiesRequested: res.copiesRequested || copiesMade, copiesNote: res.copiesNote || null };
      out.className = 'result ok';
      out.textContent = 'Print file ready: ' + state.job.fileName + (state.job.estTime ? ' · about ' + state.job.estTime : '') + (copiesMade > 1 ? ' · ' + copiesMade + ' copies on one plate, one print job.' : '') + (res.copiesNote ? ' ' + res.copiesNote : '');
      $('fileName').textContent = state.job.fileName;
      $('fileCopies').textContent = copiesMade > 1 ? copiesMade + ' copies on one plate — one job' : '1 copy';
      $('fileSize').textContent = state.job.size || '—';
      $('fileTime').textContent = state.job.estTime || '—';
      setText('fileLogo', state.create.addLogo ? 'P.S logo: ' + state.create.logoStyle + ' — raised mark added by the cloud' : 'P.S logo: off');
      show($('fileCard'));
      if (state.job.gcodeUrl && $('downloadGcode')) { $('downloadGcode').href = state.job.gcodeUrl; $('downloadGcode').hidden = false; }
      $('sendBtn').disabled = false;
      $('toStep4').disabled = false;
      saveMadeFile(res);
    }).catch(function (err) {
      setJob('convert', 'failed');
      out.className = 'result bad';
      out.textContent = 'The cloud could not make the file (' + err.message + '). The job has been saved in your queue and will be retried when you are live again.';
      Queue.add(Object.assign({}, job, { photoBlob: null, photoDataUrl: state.photo.dataUrl }));
      progress(0);
    });
    // Animate the job list while the cloud works.
    setTimeout(function () { setJob('upload', 'done'); setJob('convert', 'doing'); progress(40); }, 600);
    setTimeout(function () { setJob('convert', 'done'); setJob('slice', 'doing'); progress(75); }, 1600);
  });
  $('toStep4').addEventListener('click', function () { goStep(4); });

  /* Step 4 — send to printer */
  $('sendBtn').addEventListener('click', function () {
    var out = $('sendResult');
    var isDemo = !!(state.printer.demo || cfg.demo);
    if (!isDemo && $('safetyCheck') && !$('safetyCheck').checked) {
      out.className = 'result bad';
      out.textContent = 'Please tick the box first: the bed is clear, the right filament is loaded, and you will stay near the printer.';
      return;
    }
    show($('sendProgress'));
    $('sendBar').style.width = '20%';
    out.className = 'result'; out.textContent = 'Sending to your printer…';
    var file = null;
    if (state.job.gcodeUrl) {
      fetch(state.job.gcodeUrl).then(function (r) { if (!r.ok) throw new Error('print file download ' + r.status); return r.blob(); }).then(function (b) {
        file = new File([b], state.job.fileName, { type: 'application/octet-stream' });
        return Printer.uploadGcode(file);
      }).then(function () {
        $('sendBar').style.width = '80%';
        return Printer.printGcode(state.job.fileName, true);
      }).then(function () {
        $('sendBar').style.width = '100%';
        out.className = 'result ok';
        out.textContent = isDemo
          ? 'Demo send complete — no real printer, so nothing actually printed.'
          : 'The printer accepted the print command. Check the printer screen to confirm it has started.';
        setText('printerState', (isDemo ? 'Demo — ' : 'Print command accepted — ') + state.job.fileName);
        show($('doneBtn'));
      }).catch(function (err) {
        $('sendBar').style.width = '0%';
        out.className = 'result bad';
        out.textContent = 'Could not send it (' + explainNetError(err) + '). Your print file is still ready — you can tap Send again, or download it below.';
      });
    } else {
      // No G-code URL (demo / no cloud yet): simulate the send so the flow
      // can be tried end to end, and say so plainly.
      Printer.printGcode(state.job.fileName || 'muse-forge-print.gcode', true).then(function () {
        $('sendBar').style.width = '100%';
        out.className = 'result ok';
        out.textContent = isDemo
          ? 'Demo send complete — no real printer, so nothing actually printed. With a real printer on your hotspot, this is the step that starts the print.'
          : 'The printer accepted the print command. Check the printer screen to confirm it has started.';
        show($('doneBtn'));
      }).catch(function (err) {
        out.className = 'result bad';
        out.textContent = 'Could not send it (' + explainNetError(err) + ').';
      });
    }
  });
  $('doneBtn').addEventListener('click', function () {
    goScreen('home'); refreshQueueCount();
  });

  /* Step 2 — create-your-own mode: photo / speak / ready model.
     Switching mode shows the right box and resets the "Next" button
     until that mode has an image. */
  document.querySelectorAll('input[name="pickKind"]').forEach(function (r) {
    r.addEventListener('change', function () {
      state.create.mode = this.value;
      $('photoBox').hidden = this.value !== 'photo';
      $('voiceBox').hidden = this.value !== 'voice';
      $('modelBox').hidden = this.value !== 'model';
      if (this.value === 'model') {
        // Ready model: the store does the picking — save it to the
        // library, get the free file from its source page, slice it.
        $('toStep3').disabled = true;
      } else if (this.value === 'voice') {
        // Keep the lithophane preview visible if an image was already made.
        if (state.photo.dataUrl && state.create.imageSource === 'voice') renderLithoPreview();
        $('toStep3').disabled = !state.photo.dataUrl;
      } else if (this.value === 'photo') {
        if (state.photo.dataUrl && state.create.imageSource === 'photo') renderLithoPreview();
        $('toStep3').disabled = !state.photo.dataUrl;
      } else {
        $('toStep3').disabled = true;
      }
    });
  });

  /* Queue: message for the AIs */
  $('queueMsgBtn').addEventListener('click', function () {
    var t = $('msgInput').value.trim();
    if (!t) return;
    Queue.add({ kind: 'message', text: t }).then(function () {
      $('msgInput').value = '';
      renderQueue();
    });
  });

  /* ============ MASTER (v3): library, saved files, edit, logo, settings == */
  /* All of this runs on the phone, £0, no account, no paid service.
     Saved files, settings and profiles live in IndexedDB (durable —
     survives the app closing and the phone restarting). The library
     works offline: the catalogue and the saved files are cached on
     the phone, and the printer list refreshes when the printer is
     reachable again. Nothing here is faked: if the printer does not
     answer, or a save fails, the app says so and keeps the job queued. */

  /* ---- filament colours Shane actually uses --------------------------- */
  var FILAMENTS = [
    { id: 'pla-black',    name: 'Black PLA+ — SUNLU PLA+ 1.75 mm', hex: '#1a1a1a', material: 'pla' },
    { id: 'pla-white',    name: 'White Rapid PLA — Flashforge 1.75 mm', hex: '#f2f2f2', material: 'pla' },
    { id: 'rainbow-silk', name: 'Rainbow silk PLA', hex: '#ff4fd8', material: 'pla-silk', rainbow: true },
    { id: 'glow',         name: 'Glow-in-the-dark PLA — PARKED until the hardened 0.6 mm nozzle arrives', hex: '#b8ff9e', material: 'pla', parked: true },
    { id: 'red',    name: 'Red PLA',    hex: '#d92626', material: 'pla' },
    { id: 'blue',   name: 'Blue PLA',   hex: '#2563eb', material: 'pla' },
    { id: 'green',  name: 'Green PLA',  hex: '#16a34a', material: 'pla' },
    { id: 'yellow', name: 'Yellow PLA', hex: '#facc15', material: 'pla' },
    { id: 'orange', name: 'Orange PLA', hex: '#f97316', material: 'pla' },
    { id: 'purple', name: 'Purple PLA', hex: '#a855f7', material: 'pla' },
    { id: 'pink',   name: 'Pink PLA',   hex: '#ff4fd8', material: 'pla' },
    { id: 'grey',   name: 'Grey PLA',   hex: '#9ca3af', material: 'pla' },
    { id: 'petg-black', name: 'Black PETG — tougher', hex: '#222222', material: 'petg' },
    { id: 'petg-white', name: 'White PETG — tougher', hex: '#eeeeee', material: 'petg' }
  ];
  function filamentById(id) {
    for (var i = 0; i < FILAMENTS.length; i++) if (FILAMENTS[i].id === id) return FILAMENTS[i];
    return FILAMENTS[0];
  }

  /* ---- master print profile (owner mode) ------------------------------- */
  var DEFAULT_PROFILE = {
    name: 'AD5X PLA — standard',
    layerHeight: 0.2, infill: 15, infillPattern: 'gyroid', speed: 50,
    nozzleTemp: 210, bedTemp: 60, supports: false, adhesion: 'skirt',
    filament: 'pla-black', filamentCustom: '',
    addLogo: true, logoStyle: 'ps'
  };
  var PROFILE_KEY = 'museforge.profile.v1';
  var profile = loadProfile();
  function loadProfile() {
    try {
      var raw = localStorage.getItem(PROFILE_KEY);
      if (raw) return Object.assign({}, DEFAULT_PROFILE, JSON.parse(raw));
    } catch (e) { /* fresh start */ }
    return Object.assign({}, DEFAULT_PROFILE);
  }
  function saveProfile(msg) {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) {}
    ForgeDB.put('kv', { key: 'profile', value: profile, updatedAt: new Date().toISOString() }).catch(function () {});
    if (msg) setText('masterResult', msg);
    var el = $('masterResult'); if (el) el.className = 'result ok';
    renderColourSwatches();
  }

  /* ---- durable store (IndexedDB v2 — same DB as the queue) ------------- */
  var ForgeDB = (function () {
    var DB = 'museforge', VER = 2, db = null;
    function open() {
      return new Promise(function (res, rej) {
        if (db) return res(db);
        var req = indexedDB.open(DB, VER);
        req.onupgradeneeded = function () {
          var d = req.result;
          // The index belongs to the object store (IDBDatabase has no
          // createIndex). Get-or-create the store, then add the index if
          // it is missing — so a v1 database upgrades cleanly too.
          var store = d.objectStoreNames.contains('queue')
            ? req.transaction.objectStore('queue')
            : d.createObjectStore('queue', { keyPath: 'id', autoIncrement: true });
          if (!store.indexNames.contains('byStatus')) store.createIndex('byStatus', 'status', { unique: false });
          if (!d.objectStoreNames.contains('saved')) d.createObjectStore('saved', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('profiles')) d.createObjectStore('profiles', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv', { keyPath: 'key' });
        };
        req.onsuccess = function () { db = req.result; res(db); };
        req.onerror = function () { rej(req.error); };
        req.onblocked = function () { rej(new Error('IndexedDB upgrade blocked — close other Muse Forge tabs and reload.')); };
      });
    }
    function run(store, mode, fn) {
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var tx = d.transaction(store, mode);
          var out;
          try { out = fn(tx.objectStore(store)); } catch (e) { return rej(e); }
          tx.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
          tx.onerror = function () { rej(tx.error); };
          if (out && out.onsuccess) { out.onsuccess = function () {}; out.onerror = function () { rej(out.error); }; }
        });
      });
    }
    function put(store, val) {
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var tx = d.transaction(store, 'readwrite');
          var rq = tx.objectStore(store).put(val);
          rq.onsuccess = function () { res(rq.result); };
          rq.onerror = function () { rej(rq.error); };
        });
      });
    }
    function getAll(store) {
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var rq = d.transaction(store, 'readonly').objectStore(store).getAll();
          rq.onsuccess = function () { res(rq.result || []); };
          rq.onerror = function () { rej(rq.error); };
        });
      });
    }
    function get(store, key) {
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var rq = d.transaction(store, 'readonly').objectStore(store).get(key);
          rq.onsuccess = function () { res(rq.result || null); };
          rq.onerror = function () { rej(rq.error); };
        });
      });
    }
    function del(store, key) {
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var tx = d.transaction(store, 'readwrite');
          tx.objectStore(store).delete(key);
          tx.oncomplete = function () { res(); };
          tx.onerror = function () { rej(tx.error); };
        });
      });
    }
    return { open: open, put: put, getAll: getAll, get: get, del: del };
  })();

  /* ---- save a made print file, durably. Never silently lose one. ------ */
  function saveMadeFile(res) {
    var el = $('saveState');
    function savedOk(name) {
      if (el) { el.className = 'result ok'; el.textContent = '✓ Saved in this app — "' + name + '" is kept on your phone, even if you close the app. Find it in the Print Library → Saved.'; }
      renderLibrary();
    }
    function savedFail(err) {
      // Keep it queued so it is not lost, and say so plainly.
      Queue.add({ kind: 'print', fileName: res.fileName, name: res.fileName, saveFailed: true, error: String(err && err.message || err) });
      if (el) { el.className = 'result bad'; el.textContent = 'Save failed (' + (err && err.message || err) + ') — the file was NOT lost, it is kept in your queue. Try again from the Print Library.'; }
    }
    var url = cloudFileUrl(res.gcodeUrl) || cloudFileUrl(res.stlUrl);
    if (!url) { // Demo / no cloud file yet: save the job details, no blob.
      ForgeDB.put('saved', {
        id: 'saved-' + (res.jobId || Date.now()), name: res.fileName || 'muse-forge-print',
        kind: 'job', fileName: res.fileName || '', size: res.size || '', estTime: res.estTime || '',
        material: res.material || '', status: 'saved — file not downloaded yet (demo / no cloud file)',
        copies: res.copies || state.copies || 1,
        settings: Object.assign({}, profile), logo: state.create.addLogo ? state.create.logoStyle : 'none',
        notes: '', createdAt: new Date().toISOString(), blob: null
      }).then(function () { savedOk(res.fileName || 'print'); }).catch(savedFail);
      return;
    }
    fetch(url).then(function (r) { if (!r.ok) throw new Error('download ' + r.status); return r.blob(); }).then(function (blob) {
      return ForgeDB.put('saved', {
        id: 'saved-' + (res.jobId || Date.now()), name: res.fileName || 'muse-forge-print',
        kind: res.gcodeUrl ? 'gcode' : 'stl', fileName: res.fileName || '',
        size: (blob.size / 1024).toFixed(0) + ' KB', bytes: blob.size, estTime: res.estTime || '',
        material: res.material || '', status: 'saved',
        copies: res.copies || state.copies || 1,
        settings: Object.assign({}, profile), logo: state.create.addLogo ? state.create.logoStyle : 'none',
        notes: '', createdAt: new Date().toISOString(), blob: blob
      });
    }).then(function () { savedOk(res.fileName || 'print'); }).catch(savedFail);
  }

  /* ---- P.S catalogue (real names/prices from data/prints.json) --------- */
  var CATALOGUE = [];
  function loadCatalogue() {
    return fetch('catalogue.json').then(function (r) { if (!r.ok) throw new Error('catalogue ' + r.status); return r.json(); })
      .then(function (j) { CATALOGUE = j.items || []; renderLibrary(); })
      .catch(function () {
        CATALOGUE = [];
        var el = $('catalogueNote');
        if (el) el.textContent = 'Catalogue could not load — it needs one online visit first, then it works offline. Saved prints and printer files below still work.';
        renderLibrary();
      });
  }

  /* ---- free model store (store-catalogue.json — 35 best-rated free models) */
  /* Rank order from the file (best-rated first). The app never hosts the
     files — every model links out to its source page, and the licence
     line says plainly that most are personal-use only. "Save to Library"
     keeps the model in IndexedDB so it can be sliced + queued like any
     other print; the file itself still comes from the source page. */
  var STORE = [];
  var storeFilter = 'all';
  var storeReturnTo = 'home';
  function loadStore() {
    return fetch('store-catalogue.json').then(function (r) { if (!r.ok) throw new Error('store ' + r.status); return r.json(); })
      .then(function (j) {
        STORE = (j.models || []).slice().sort(function (a, b) { return (a.rank || 99) - (b.rank || 99); });
        var sel = $('storeFilter');
        if (sel) {
          var cats = [];
          STORE.forEach(function (m) { if (cats.indexOf(m.category) === -1) cats.push(m.category); });
          cats.sort();
          cats.forEach(function (c) {
            var o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o);
          });
        }
        renderStore();
      })
      .catch(function () {
        var el = $('storeCount');
        if (el) el.textContent = 'Store could not load — it needs one online visit first, then it works offline.';
        renderStore();
      });
  }
  function storeRating(m) {
    if (m.rating && m.rating !== 'not shown' && m.ratings_count) return '★ ' + m.rating + ' (' + m.ratings_count + ' ratings)';
    return 'No star rating — ordered by downloads';
  }
  function storeCounts(m) {
    var bits = [];
    if (m.downloads && m.downloads !== 'not shown') bits.push(m.downloads + ' downloads');
    if (m.makes && m.makes !== 'not shown') bits.push(m.makes + ' makes');
    if (m.likes) bits.push(m.likes + ' likes');
    return bits.join(' · ') || 'Counts not shown on the source page';
  }
  function renderStore() {
    var box = $('storeList'); if (!box) return;
    box.innerHTML = '';
    var shown = 0;
    STORE.forEach(function (m) {
      if (storeFilter !== 'all' && m.category !== storeFilter) return;
      shown++;
      var div = document.createElement('div');
      div.className = 'lib-card store-card';
      // Thumbnail — the model's own photo from its source page (linked, never
      // re-hosted as ours). If no image could be sourced, say so plainly
      // instead of showing a wrong picture.
      if (m.image) {
        var thumb = document.createElement('img');
        thumb.className = 'store-thumb';
        thumb.src = m.image;
        thumb.alt = 'Photo of ' + m.name;
        thumb.loading = 'lazy'; thumb.decoding = 'async';
        // A dead thumbnail must never show as a broken image: swap it for
        // the same honest note as a model with no photo at all.
        thumb.onerror = function () {
          var noThumb = document.createElement('div');
          noThumb.className = 'store-thumb-missing';
          noThumb.textContent = 'Photo on the source page — tap “Get the free file” to see it.';
          if (thumb.parentNode) thumb.parentNode.replaceChild(noThumb, thumb);
        };
        div.appendChild(thumb);
      } else {
        var noThumb = document.createElement('div');
        noThumb.className = 'store-thumb-missing';
        noThumb.textContent = 'Photo on the source page — tap “Get the free file” to see it.';
        div.appendChild(noThumb);
      }
      var head = document.createElement('div');
      head.className = 'store-head';
      var rank = document.createElement('span'); rank.className = 'store-rank'; rank.textContent = '#' + m.rank;
      var title = document.createElement('strong'); title.textContent = m.name;
      head.appendChild(rank); head.appendChild(title);
      div.appendChild(head);
      var meta = document.createElement('span'); meta.className = 'lib-meta';
      meta.textContent = 'by ' + m.creator + ' · ' + m.site + ' · ' + m.category;
      div.appendChild(meta);
      var stars = document.createElement('span'); stars.className = 'lib-meta';
      stars.textContent = storeRating(m) + ' · ' + storeCounts(m);
      div.appendChild(stars);
      if (m.note) { var note = document.createElement('span'); note.className = 'lib-note'; note.textContent = m.note; div.appendChild(note); }
      if (m.commercial_ok) {
        var badge = document.createElement('span'); badge.className = 'lib-status good';
        badge.textContent = 'Commercial OK — may sell prints (check the licence on the source page)';
        div.appendChild(badge);
      }
      var acts = document.createElement('span'); acts.className = 'lib-actions';
      var get = document.createElement('a');
      get.className = 'ghost-btn small store-link'; get.href = m.url; get.target = '_blank'; get.rel = 'noopener';
      get.textContent = 'Get the free file ↗';
      acts.appendChild(get);
      // Copies picker on every store print: pick how many go on one plate,
      // then save it — the count is kept with the print in the Library.
      var copiesSel = document.createElement('select');
      copiesSel.className = 'copies-select';
      copiesSel.setAttribute('aria-label', 'How many copies on one plate for ' + m.name);
      [1, 2, 3, 4, 6].forEach(function (n) {
        var o = document.createElement('option'); o.value = String(n); o.textContent = n + (n === 1 ? ' copy' : ' copies'); copiesSel.appendChild(o);
      });
      acts.appendChild(copiesSel);
      var save = document.createElement('button'); save.type = 'button'; save.className = 'ghost-btn small'; save.textContent = 'Save to Library';
      save.addEventListener('click', function () { saveStoreModel(m, save, parseInt(copiesSel.value, 10) || 1); });
      acts.appendChild(save);
      div.appendChild(acts);
      box.appendChild(div);
    });
    setText('storeCount', STORE.length ? shown + ' of ' + STORE.length + ' free models · best-rated first' : 'Store not loaded yet.');
  }
  function saveStoreModel(m, btn, copies) {
    var id = 'store-' + m.rank;
    var n = Math.max(1, Math.min(6, Math.floor(copies) || 1));
    ForgeDB.get('saved', id).then(function (existing) {
      if (existing) {
        setText('storeResult', '“' + m.name + '” is already in your Library.');
        $('storeResult').className = 'result ok';
        return;
      }
      return ForgeDB.put('saved', {
        id: id, name: m.name, kind: 'store', fileName: '', size: '', estTime: '',
        material: '', status: 'saved from the free store — get the file from the source page',
        copies: n,
        settings: Object.assign({}, profile), logo: profile.addLogo ? (profile.logoStyle || 'ps') : 'none',
        notes: 'Free model by ' + m.creator + ' on ' + m.site + ' (' + m.category + '). ' + (m.note || '') + ' Personal use unless the source page says commercial OK.',
        sourceUrl: m.url, sourceSite: m.site, creator: m.creator, category: m.category,
        commercialOk: !!m.commercial_ok, createdAt: new Date().toISOString(), blob: null
      }).then(function () {
        setText('storeResult', '✓ Saved “' + m.name + '” to your Library' + (n > 1 ? ' — ' + n + ' copies on one plate. Get the free file from the source page, then slice ' + n + ' copies side by side for your printer.' : '. Get the free file from the source page, then slice it for your printer.'));
        $('storeResult').className = 'result ok';
        if (btn) { btn.textContent = '✓ Saved'; btn.disabled = true; }
        renderLibrary();
      });
    }).catch(function (err) {
      setText('storeResult', 'Save failed (' + (err && err.message || err) + ') — nothing was deleted, try again.');
      $('storeResult').className = 'result bad';
    });
  }
  function bindStore() {
    function open(from) { storeReturnTo = from || 'home'; goScreen('store'); renderStore(); }
    var b1 = $('storeBtn'); if (b1) b1.addEventListener('click', function () { open('home'); });
    var b2 = $('storeBtn2'); if (b2) b2.addEventListener('click', function () { open('library'); });
    var b3 = $('openStoreBtn'); if (b3) b3.addEventListener('click', function () { open('wizard'); });
    var back = $('storeBackBtn'); if (back) back.addEventListener('click', function () {
      if (storeReturnTo === 'wizard') { goScreen('wizard'); goStep(2); }
      else if (storeReturnTo === 'library') { goScreen('library'); renderLibrary(); }
      else goScreen('home');
    });
    var f = $('storeFilter'); if (f) f.addEventListener('change', function () { storeFilter = f.value; renderStore(); });
  }

  /* ---- print library: printer files + saved files + catalogue ---------- */
  var printerFiles = [];
  var libQuery = '';
  function refreshPrinterFiles() {
    if (!state.printer.found) { printerFiles = []; renderLibrary(); return; }
    Printer.listFiles().then(function (files) { printerFiles = files || []; renderLibrary(); })
      .catch(function (err) {
        printerFiles = [{ name: '(could not read the printer file list)', size: '', status: 'error — ' + err.message }];
        renderLibrary();
      });
  }
  function libCard(item) {
    var div = document.createElement('div');
    div.className = 'lib-card';
    var meta = [];
    if (item.price != null) meta.push('£' + Number(item.price).toFixed(2));
    if (item.size) meta.push(item.size);
    if (item.material) meta.push(item.material);
    if (item.colour) meta.push(item.colour);
    if (item.estTime) meta.push('~' + item.estTime);
    if (item.printHours != null) meta.push(item.printHours + ' h print');
    if (item.weight) meta.push(item.weight + ' g');
    var status = item.status || '';
    div.innerHTML = '<strong></strong><span class="lib-meta"></span><span class="lib-status"></span><span class="lib-note"></span><span class="lib-actions"></span>';
    div.querySelector('strong').textContent = item.name;
    div.querySelector('.lib-meta').textContent = meta.join(' · ') || '—';
    var st = div.querySelector('.lib-status');
    st.textContent = status;
    st.className = 'lib-status ' + (status.indexOf('live') === 0 || status === 'saved' || status.indexOf('ready') === 0 || status.indexOf('printing') === 0 ? 'good' : status.indexOf('draft') === 0 || status.indexOf('placeholder') === 0 || status.indexOf('unconfirmed') === 0 ? 'warn' : status.indexOf('error') === 0 || status.indexOf('failed') === 0 ? 'bad' : '');
    div.querySelector('.lib-note').textContent = item.note || '';
    var acts = div.querySelector('.lib-actions');
    (item.actions || []).forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ghost-btn small'; b.textContent = a.label;
      b.addEventListener('click', a.fn);
      acts.appendChild(b);
    });
    return div;
  }
  function renderLibrary() {
    var q = (libQuery || '').toLowerCase();
    function match(s) { return !q || String(s || '').toLowerCase().indexOf(q) !== -1; }
    var pf = $('printerFiles'); if (!pf) return;
    pf.innerHTML = '';
    var pCount = 0;
    if (!state.printer.found) {
      pf.innerHTML = '<p class="hint">Not connected to a printer yet. Connect in step 1 of the wizard (or use demo mode) and the files on your printer show here. Demo mode shows sample files.</p>';
    } else if (!printerFiles.length) {
      pf.innerHTML = '<p class="hint">Connected, but no files listed yet — tap “Refresh printer files”. If the printer answers but the list format is not recognised, the app says so instead of guessing.</p>';
    } else {
      printerFiles.forEach(function (f) {
        if (!match(f.name)) return;
        pCount++;
        pf.appendChild(libCard({
          name: f.name, size: f.size || '', status: f.status || 'on printer',
          actions: [
            { label: 'Print this', fn: function () { printPrinterFile(f.name); } }
          ]
        }));
      });
      if (!pCount) pf.innerHTML = '<p class="hint">No printer files match “' + libQuery + '”.</p>';
    }
    setText('printerCount', state.printer.found ? printerFiles.length + ' file' + (printerFiles.length === 1 ? '' : 's') : 'not connected');
    ForgeDB.getAll('saved').then(function (items) {
      var box = $('savedFiles'); if (!box) return;
      box.innerHTML = '';
      var shown = 0;
      items.slice().reverse().forEach(function (it) {
        if (!match(it.name + ' ' + (it.notes || '') + ' ' + (it.fileName || ''))) return;
        shown++;
        var acts = [
          { label: 'Edit', fn: function () { openEdit(it.id); } },
          { label: 'Print', fn: function () { printSavedFile(it); } },
          { label: 'Download', fn: function () { downloadSavedFile(it); } },
          { label: 'Delete', fn: function () { deleteSavedFile(it.id, it.name); } }
        ];
        if (it.sourceUrl) acts.unshift({ label: 'Get the free file ↗', fn: function () { window.open(it.sourceUrl, '_blank', 'noopener'); } });
        var copiesNote = (it.copies && it.copies > 1) ? it.copies + ' copies on one plate. ' : '';
        var card = libCard({
          name: it.name, size: it.size || '', material: it.material || '',
          estTime: it.estTime || '', status: it.status || 'saved',
          note: copiesNote + (it.logo && it.logo !== 'none' ? 'P.S logo: ' + it.logo + '. ' : '') + (it.notes || '') + (it.commercialOk ? ' Commercial OK.' : ''),
          actions: acts
        });
        // Copies picker on every saved print: change it here and it is
        // saved straight away, ready for the next print. "Duplicate ×2"
        // doubles it (1→2, 2→4, capped at 6).
        var actsEl = card.querySelector('.lib-actions');
        if (actsEl) {
          var sel = document.createElement('select');
          sel.className = 'copies-select';
          sel.setAttribute('aria-label', 'How many copies on one plate for ' + it.name);
          [1, 2, 3, 4, 6].forEach(function (n) {
            var o = document.createElement('option'); o.value = String(n); o.textContent = n + (n === 1 ? ' copy' : ' copies'); sel.appendChild(o);
          });
          var cv = [1, 2, 3, 4, 6].indexOf(it.copies || 1) === -1 ? 1 : (it.copies || 1);
          sel.value = String(cv);
          sel.addEventListener('change', function () {
            var n = parseInt(sel.value, 10) || 1;
            ForgeDB.get('saved', it.id).then(function (rec) {
              if (!rec) return;
              rec.copies = n; rec.updatedAt = new Date().toISOString();
              return ForgeDB.put('saved', rec);
            }).then(function () {
              renderLibrary();
              setText('libResult', '✓ "' + it.name + '" set to ' + n + (n === 1 ? ' copy' : ' copies') + ' on one plate.');
              $('libResult').className = 'result ok';
            }).catch(function (err) {
              setText('libResult', 'Could not save the copy count (' + (err && err.message || err) + ') — try again, nothing was deleted.');
              $('libResult').className = 'result bad';
            });
          });
          actsEl.appendChild(sel);
          var dup = document.createElement('button');
          dup.type = 'button'; dup.className = 'ghost-btn small'; dup.textContent = 'Duplicate ×2';
          dup.addEventListener('click', function () {
            var cur = it.copies || 1;
            var next = cur >= 6 ? 6 : Math.min(6, cur * 2);
            ForgeDB.get('saved', it.id).then(function (rec) {
              if (!rec) return;
              rec.copies = next; rec.updatedAt = new Date().toISOString();
              return ForgeDB.put('saved', rec);
            }).then(function () {
              renderLibrary();
              setText('libResult', '✓ Duplicated — "' + it.name + '" is now ' + next + ' copies on one plate.');
              $('libResult').className = 'result ok';
            });
          });
          actsEl.appendChild(dup);
        }
        box.appendChild(card);
      });
      setText('savedCount', items.length + ' saved');
      var sc = $('savedCountHome'); if (sc) sc.textContent = items.length + ' saved';
      if (!items.length) box.innerHTML = '<p class="hint">Nothing saved yet. When the cloud makes a print file, it is saved here automatically — and you can save any print from the wizard. Saved prints stay on your phone, even if you close the app or restart it.</p>';
      else if (!shown) box.innerHTML = '<p class="hint">No saved prints match “' + libQuery + '”.</p>';
    }).catch(function () {
      var box = $('savedFiles'); if (box) box.innerHTML = '<p class="hint">Saved prints could not be read (storage unavailable on this browser). Nothing was deleted — try closing other tabs and reloading.</p>';
    });
    var cat = $('catalogueFiles'); if (!cat) return;
    cat.innerHTML = '';
    var shown = 0;
    CATALOGUE.forEach(function (it) {
      if (!match(it.name + ' ' + it.category + ' ' + (it.description || ''))) return;
      shown++;
      var status = it.status === 'live' ? 'live — for sale' : it.status === 'unconfirmed' ? 'placeholder — unconfirmed' : 'draft — not for sale yet';
      cat.appendChild(libCard({
        name: it.name, price: it.price_gbp, material: it.material || '', size: '',
        printHours: it.print_hours, weight: it.weight_g ? it.weight_g : null,
        status: status, note: it.placeholder_note || '',
        actions: it.status === 'live'
          ? [{ label: 'Print (owner)', fn: function () { alert('Live shop item — the print file for this one is not attached in the catalogue yet. Shane: add the STL/G-code to the catalogue entry and it will print from here.'); } }]
          : []
      }));
    });
    setText('catalogueCount', CATALOGUE.length ? CATALOGUE.length + ' items · ' + CATALOGUE.filter(function (i) { return i.status === 'live'; }).length + ' live' : 'not loaded');
    if (!CATALOGUE.length) cat.innerHTML = '<p class="hint">Catalogue not loaded yet.</p>';
    else if (!shown) cat.innerHTML = '<p class="hint">No catalogue prints match “' + libQuery + '”.</p>';
  }
  function printPrinterFile(fileName) {
    var out = $('libResult');
    if (out) { out.className = 'result'; out.textContent = 'Starting "' + fileName + '" on the printer…'; }
    Printer.printGcode(fileName, true).then(function () {
      if (out) { out.className = 'result ok'; out.textContent = 'The printer accepted the print command for "' + fileName + '". Check the printer screen to confirm it has started.'; }
    }).catch(function (err) {
      if (out) { out.className = 'result bad'; out.textContent = 'Could not start it (' + explainNetError(err) + '). It stays on the printer — nothing was deleted.'; }
    });
  }
  function printSavedFile(it) {
    var out = $('libResult');
    var copies = it.copies || 1;
    if (it.kind === 'store') {
      if (out) { out.className = 'result bad'; out.textContent = '"' + it.name + '" is a free-store model — get the file from its source page first (tap “Get the free file”), then slice it for your printer' + (copies > 1 ? ' — slice ' + copies + ' copies on one plate (in your slicer, duplicate the model to ' + copies + ' and arrange them side by side, so one job prints them all)' : '') + '. The file itself is never stored here.'; }
      return;
    }
    if (!it.blob) {
      if (out) { out.className = 'result bad'; out.textContent = '"' + it.name + '" has no file stored on this phone (it was saved as a job note, e.g. from demo mode). Make the file again from the wizard and it will save properly.'; }
      return;
    }
    if (copies > 1) {
      // Honest limit: the file saved on this phone was already sliced as
      // ONE copy. The app cannot turn a finished G-code file into N
      // copies on one plate — that needs a fresh slice. It will not send
      // the same file N times one after another, because that is not one
      // print and it wastes the time Shane is trying to save. Point at
      // the wizard, where the cloud arranges N copies and slices once.
      if (out) { out.className = 'result bad'; out.textContent = '"' + it.name + '" is set to ' + copies + ' copies, but the file saved on this phone was sliced as 1 copy. To print ' + copies + ' copies on one plate, make it again from Create your own with ' + copies + ' copies picked — the cloud arranges them side by side and one job prints them all. This saved file is still here if you want a single print.'; }
      return;
    }
    var file = new File([it.blob], it.fileName || it.name, { type: 'text/plain' });
    if (out) { out.className = 'result'; out.textContent = 'Sending "' + it.name + '" to the printer…'; }
    Printer.uploadGcode(file).then(function () { return Printer.printGcode(file.name, true); }).then(function () {
      if (out) { out.className = 'result ok'; out.textContent = 'The printer accepted the print command for "' + it.name + '". Check the printer screen to confirm it has started.'; }
    }).catch(function (err) {
      if (out) { out.className = 'result bad'; out.textContent = 'Could not send it (' + explainNetError(err) + '). The saved file is still here — nothing was lost.'; }
    });
  }
  function downloadSavedFile(it) {
    if (!it.blob) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(it.blob);
    a.download = it.fileName || it.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  function deleteSavedFile(id, name) {
    if (!window.confirm('Delete "' + name + '" from Saved? This only deletes the copy on this phone.')) return;
    ForgeDB.del('saved', id).then(function () { renderLibrary(); setText('libResult', 'Deleted "' + name + '" from Saved.'); });
  }

  /* ---- edit a saved print (owner) -------------------------------------- */
  var editingId = null;
  function openEdit(id) {
    ForgeDB.get('saved', id).then(function (it) {
      if (!it) { setText('editResult', 'That saved print could not be found.'); return; }
      editingId = id;
      var s = it.settings || Object.assign({}, DEFAULT_PROFILE);
      $('editName').value = it.name || '';
      $('editNotes').value = it.notes || '';
      $('editFile').textContent = (it.fileName || it.name) + ' · ' + (it.size || '') + ' · ' + (it.status || 'saved');
      $('editLayer').value = s.layerHeight; $('editLayerVal').textContent = s.layerHeight + ' mm';
      $('editInfill').value = s.infill; $('editInfillVal').textContent = s.infill + '%';
      $('editInfillPattern').value = s.infillPattern || 'gyroid';
      $('editSpeed').value = s.speed; $('editSpeedVal').textContent = s.speed + ' mm/s';
      $('editNozzle').value = s.nozzleTemp; $('editBed').value = s.bedTemp;
      $('editSupports').checked = !!s.supports;
      $('editAdhesion').value = s.adhesion || 'skirt';
      $('editColour').value = s.filament || 'pla-black';
      $('editLogo').checked = !!(it.logo && it.logo !== 'none');
      $('editLogoStyle').value = (it.logo && it.logo !== 'none') ? it.logo : 'ps';
      setText('editResult', '');
      goScreen('edit');
    });
  }
  function bindEdit() {
    function live(id, valId, fmt) {
      var el = $(id); if (!el) return;
      el.addEventListener('input', function () { setText(valId, fmt(el.value)); });
    }
    live('editLayer', 'editLayerVal', function (v) { return v + ' mm'; });
    live('editInfill', 'editInfillVal', function (v) { return v + '%'; });
    live('editSpeed', 'editSpeedVal', function (v) { return v + ' mm/s'; });
    $('saveEditBtn').addEventListener('click', function () {
      if (!editingId) return;
      ForgeDB.get('saved', editingId).then(function (it) {
        if (!it) return;
        it.name = $('editName').value.trim() || it.name;
        it.notes = $('editNotes').value.trim();
        it.settings = {
          layerHeight: parseFloat($('editLayer').value), infill: parseInt($('editInfill').value, 10),
          infillPattern: $('editInfillPattern').value, speed: parseInt($('editSpeed').value, 10),
          nozzleTemp: parseInt($('editNozzle').value, 10), bedTemp: parseInt($('editBed').value, 10),
          supports: $('editSupports').checked, adhesion: $('editAdhesion').value,
          filament: $('editColour').value, filamentCustom: (it.settings && it.settings.filamentCustom) || ''
        };
        it.logo = $('editLogo').checked ? $('editLogoStyle').value : 'none';
        it.updatedAt = new Date().toISOString();
        return ForgeDB.put('saved', it);
      }).then(function () {
        setText('editResult', '✓ Saved. Your changes are kept on this phone.');
        $('editResult').className = 'result ok';
        renderLibrary();
      }).catch(function (err) {
        setText('editResult', 'Save failed (' + err.message + ') — your changes were NOT saved. Nothing was deleted; try again.');
        $('editResult').className = 'result bad';
      });
    });
    $('editBackBtn').addEventListener('click', function () { goScreen('library'); renderLibrary(); });
    $('editDeleteBtn').addEventListener('click', function () {
      if (!editingId) return;
      ForgeDB.get('saved', editingId).then(function (it) { if (it) deleteSavedFile(editingId, it.name); goScreen('library'); });
    });
  }

  /* ---- master settings panel (owner mode) ------------------------------- */
  function renderColourSwatches() {
    var box = $('colourSwatches'); if (!box) return;
    box.innerHTML = '';
    FILAMENTS.forEach(function (f) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch' + (profile.filament === f.id ? ' picked' : '') + (f.parked ? ' parked' : '');
      b.title = f.name + (f.parked ? ' — parked, do not use yet' : '');
      b.setAttribute('aria-label', f.name);
      b.style.background = f.rainbow ? 'linear-gradient(135deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f)' : f.hex;
      b.addEventListener('click', function () {
        if (f.parked) {
          setText('masterResult', 'Glow is parked until the hardened 0.6 mm nozzle arrives — pick another colour for now.');
          $('masterResult').className = 'result bad';
          return;
        }
        profile.filament = f.id;
        saveProfile('✓ Saved — filament colour: ' + f.name + '.');
        syncMasterForm();
      });
      box.appendChild(b);
    });
    var cur = filamentById(profile.filament);
    setText('colourName', cur.name + (profile.filamentCustom ? ' · custom: ' + profile.filamentCustom : ''));
  }
  function syncMasterForm() {
    var set = function (id, v) { var el = $(id); if (el) el.value = v; };
    set('msLayer', profile.layerHeight); setText('msLayerVal', profile.layerHeight + ' mm');
    set('msInfill', profile.infill); setText('msInfillVal', profile.infill + '%');
    set('msInfillPattern', profile.infillPattern);
    set('msSpeed', profile.speed); setText('msSpeedVal', profile.speed + ' mm/s');
    set('msNozzle', profile.nozzleTemp); set('msBed', profile.bedTemp);
    var sup = $('msSupports'); if (sup) sup.checked = !!profile.supports;
    set('msAdhesion', profile.adhesion);
    set('msCustomColour', profile.filamentCustom || '');
    var logo = $('msLogo'); if (logo) logo.checked = !!profile.addLogo;
    set('msLogoStyle', profile.logoStyle || 'ps');
    renderColourSwatches();
  }
  function bindMaster() {
    function num(id, key, fmt, valId) {
      var el = $(id); if (!el) return;
      el.addEventListener('input', function () {
        profile[key] = parseFloat(el.value);
        if (valId) setText(valId, fmt(el.value));
        saveProfile('✓ Saved — ' + key + ' updated.');
      });
    }
    num('msLayer', 'layerHeight', function (v) { return v + ' mm'; }, 'msLayerVal');
    num('msInfill', 'infill', function (v) { return v + '%'; }, 'msInfillVal');
    num('msSpeed', 'speed', function (v) { return v + ' mm/s'; }, 'msSpeedVal');
    num('msNozzle', 'nozzleTemp', function (v) { return v + '°C'; });
    num('msBed', 'bedTemp', function (v) { return v + '°C'; });
    var pat = $('msInfillPattern'); if (pat) pat.addEventListener('change', function () { profile.infillPattern = pat.value; saveProfile('✓ Saved — infill pattern: ' + pat.value + '.'); });
    var sup = $('msSupports'); if (sup) sup.addEventListener('change', function () { profile.supports = sup.checked; saveProfile('✓ Saved — supports ' + (sup.checked ? 'on' : 'off') + '.'); });
    var adh = $('msAdhesion'); if (adh) adh.addEventListener('change', function () { profile.adhesion = adh.value; saveProfile('✓ Saved — adhesion: ' + adh.value + '.'); });
    var cc = $('msCustomColour'); if (cc) cc.addEventListener('change', function () { profile.filamentCustom = cc.value; saveProfile('✓ Saved — custom colour ' + cc.value + '.'); });
    var lg = $('msLogo'); if (lg) lg.addEventListener('change', function () { profile.addLogo = lg.checked; saveProfile('✓ Saved — P.S logo ' + (lg.checked ? 'on' : 'off') + ' for new prints.'); });
    var ls = $('msLogoStyle'); if (ls) ls.addEventListener('change', function () { profile.logoStyle = ls.value; saveProfile('✓ Saved — logo style: ' + ls.value + '.'); });
    var sp = $('saveProfileBtn'); if (sp) sp.addEventListener('click', function () {
      var name = ($('profileName').value || '').trim() || profile.name || 'My profile';
      ForgeDB.put('profiles', { id: 'profile-' + Date.now(), name: name, settings: Object.assign({}, profile), createdAt: new Date().toISOString() })
        .then(function () { setText('masterResult', '✓ Profile "' + name + '" saved. It stays on this phone.'); $('masterResult').className = 'result ok'; $('profileName').value = ''; renderProfiles(); })
        .catch(function (err) { setText('masterResult', 'Profile save failed (' + err.message + ') — try again, nothing was deleted.'); $('masterResult').className = 'result bad'; });
    });
    var ex = $('exportBtn'); if (ex) ex.addEventListener('click', exportBackup);
    var ex2 = $('exportBtn2'); if (ex2) ex2.addEventListener('click', exportBackup);
  }
  function renderProfiles() {
    var box = $('profileList'); if (!box) return;
    ForgeDB.getAll('profiles').then(function (items) {
      box.innerHTML = '';
      if (!items.length) { box.innerHTML = '<p class="hint">No named profiles yet — change the settings above and tap “Save this as a profile”.</p>'; return; }
      items.slice().reverse().forEach(function (p) {
        var div = document.createElement('div');
        div.className = 'lib-card';
        div.innerHTML = '<strong></strong><span class="lib-meta"></span><span class="lib-actions"></span>';
        div.querySelector('strong').textContent = p.name;
        var s = p.settings || {};
        div.querySelector('.lib-meta').textContent = (s.layerHeight || '') + ' mm layers · ' + (s.infill || '') + '% ' + (s.infillPattern || '') + ' · ' + (s.nozzleTemp || '') + '°C / ' + (s.bedTemp || '') + '°C · ' + (filamentById(s.filament).name || '');
        var acts = div.querySelector('.lib-actions');
        var use = document.createElement('button'); use.type = 'button'; use.className = 'ghost-btn small'; use.textContent = 'Use this';
        use.addEventListener('click', function () { profile = Object.assign({}, DEFAULT_PROFILE, p.settings, { name: p.name }); saveProfile('✓ Using profile "' + p.name + '".'); syncMasterForm(); });
        var del = document.createElement('button'); del.type = 'button'; del.className = 'ghost-btn small'; del.textContent = 'Delete';
        del.addEventListener('click', function () { ForgeDB.del('profiles', p.id).then(renderProfiles); });
        acts.appendChild(use); acts.appendChild(del);
        box.appendChild(div);
      });
    });
  }
  /* Export / backup: settings, profiles, queue and saved-file details
     as one JSON file you can keep or move to another phone. The print
     files themselves download one by one from Saved (blobs cannot live
     in a JSON file). */
  function exportBackup() {
    Promise.all([ForgeDB.getAll('saved'), ForgeDB.getAll('profiles'), ForgeDB.getAll('queue'), ForgeDB.getAll('kv')]).then(function (r) {
      var data = {
        app: 'Muse Forge', exportedAt: new Date().toISOString(), version: 3,
        profile: profile,
        saved: r[0].map(function (s) { var c = Object.assign({}, s); delete c.blob; c.hasFile = !!s.blob; return c; }),
        profiles: r[1], queue: r[2], settings: r[3],
        note: 'Print files themselves are NOT in this file — download each one from Saved in the Print Library.'
      };
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'muse-forge-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      setText('masterResult', '✓ Backup downloaded. It holds your settings, profiles, queue and saved-print details. Download the print files themselves from Saved, one by one.');
      $('masterResult').className = 'result ok';
    }).catch(function (err) {
      setText('masterResult', 'Backup failed (' + err.message + '). Nothing was deleted — try again.');
      $('masterResult').className = 'result bad';
    });
  }

  /* ---- brand logo toggle in the wizard (step 2) ------------------------- */
  function bindLogoToggle() {
    var t = $('logoToggle'), s = $('logoStyle');
    if (!t) return;
    t.checked = !!profile.addLogo;
    if (s) s.value = profile.logoStyle || 'ps';
    state.create.addLogo = t.checked;
    state.create.logoStyle = s ? s.value : 'ps';
    t.addEventListener('change', function () {
      state.create.addLogo = t.checked;
      profile.addLogo = t.checked; saveProfile();
      setText('logoNote', t.checked
        ? 'On — the cloud adds a raised P.S mark to the bottom of the print (real geometry in the STL, made when the file is built). Pick “Muse Forge” for the full brand mark: same raised P.S, and the cloud notes the full crying-brain logo for the slicer step, because the brain picture needs its own logo file to emboss.'
        : 'Off — no logo on this print.');
    });
    if (s) s.addEventListener('change', function () {
      state.create.logoStyle = s.value;
      profile.logoStyle = s.value; saveProfile();
    });
  }

  /* ---- library wiring ---------------------------------------------------- */
  function bindLibrary() {
    var lib = $('libraryBtn'); if (lib) lib.addEventListener('click', function () { goScreen('library'); renderLibrary(); refreshPrinterFiles(); });
    var back = $('libraryBackBtn'); if (back) back.addEventListener('click', function () { goScreen('home'); });
    var search = $('libSearch'); if (search) search.addEventListener('input', function () { libQuery = search.value; renderLibrary(); });
    var ref = $('refreshPrinterBtn'); if (ref) ref.addEventListener('click', function () { refreshPrinterFiles(); setText('libResult', 'Checking the printer…'); });
    var home = $('homeSavedCount'); if (home) home.addEventListener('click', function () { goScreen('library'); renderLibrary(); });
  }

  /* ---- boot the master bits (after the normal boot, same file) ----------- */
  bindLibrary();
  bindEdit();
  bindMaster();
  bindLogoToggle();
  bindStore();
  syncMasterForm();
  renderProfiles();
  loadCatalogue();
  loadPrinters();
  loadStore();
  // Keep the wizard's material picker in step 2 honest with the master
  // filament choice: if Shane picked rainbow silk in Master, step 2
  // shows silk. (Normal users still just see PLA / silk / PETG.)
  (function () {
    var m = $('materialSelect');
    if (m && profile.filament === 'rainbow-silk') m.value = 'pla-silk';
    if (m && (profile.filament === 'petg-black' || profile.filament === 'petg-white')) m.value = 'petg';
  })();

  /* ---------------- boot --------------------------------------------------- */
  refreshNet();
  refreshBridge();
  refreshQueueCount();
  renderQueue();
  bindThickness();
  bindCopies();
  bindVoice();
  bindImageGen();
  // Start in photo mode (the radio is checked in the HTML).
  $('voiceBox').hidden = true;
  if (cfg.demo) { setText('printerState', 'Demo printer'); setText('hotspotState', 'Demo'); }
  else if (cfg.printerIp) { setText('printerState', 'Saved: ' + cfg.printerIp); }

  /* Service worker: cache the app shell so it opens offline. */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline use still works without it */ });
  }
})();
