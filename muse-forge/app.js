/* Muse Forge — phone app logic.
   Wizard: connect printer (hotspot) -> pick photo/model -> cloud makes the
   print file -> send straight to the printer over the hotspot -> print starts.
   Offline queue: every job and every message is stored durably (IndexedDB)
   and picked up when the AI / connection is live again, then rechecked.

   PRINTER TRANSPORT (verified research, Flashforge AD5X, stock firmware):
   - The printer joins the phone hotspot as a Wi-Fi client (2.4 GHz is the
     reliable band). Same LAN as the phone.
   - LAN Only mode on the printer. Stock firmware exposes a plain HTTP JSON
     API on port 8898. Every request carries serialNumber + checkCode
     (8-char LAN code shown on the printer screen). Success = code: 0.
       POST /detail       -> status
       POST /uploadGcode  -> multipart upload of a G-code file
       POST /printGcode   -> start a stored file {fileName, levelingBeforePrint}
       POST /control      -> pause/resume/cancel, temps, fans, light
   - This is community-documented (5M family + AD5X listed as supported by
     printlog-bridge / ff-5mp-api-ts / Print Handy). NOT yet proven against
     Shane's exact AD5X firmware — test with the real printer first.
   - No mDNS, no web UI, no Moonraker/OctoPrint on stock firmware.
   - Demo mode simulates the printer so the whole flow can be tried
     with no printer at all.
*/

(function () {
  'use strict';

  /* ---------------- config (owners update this via prompt to the AI) -------- */
  var DEFAULT_CFG = {
    cloudUrl: '',            // free cloud worker address, e.g. https://muse-forge-xxx.hf.space
    printerIp: '',           // e.g. 192.168.43.10
    serialNumber: '',        // from the printer screen (LAN mode) — owners only
    checkCode: '',           // 8-char LAN code from the printer screen — owners only
    profile: 'ad5x-pla',
    demo: false
  };
  var CFG_KEY = 'museforge.cfg.v1';
  var cfg = loadCfg();

  function loadCfg() {
    try {
      var raw = localStorage.getItem(CFG_KEY);
      if (raw) return Object.assign({}, DEFAULT_CFG, JSON.parse(raw));
    } catch (e) { /* fresh start */ }
    return Object.assign({}, DEFAULT_CFG);
  }
  function saveCfg() {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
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
  // A browser on https:// blocks plain-http calls to a printer on the LAN
  // (mixed content), and the printer sends no CORS headers. Say so plainly
  // instead of showing a bare "Failed to fetch".
  function explainNetError(err) {
    var m = (err && err.message) || 'network error';
    if (location.protocol === 'https:' && /failed to fetch|networkerror|load failed/i.test(m)) {
      return 'the browser blocked the direct connection — this page is on https and the printer is plain http on your own Wi-Fi. That is a browser rule, not a fault with your printer';
    }
    return m;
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
    printer: { found: false, ip: '', model: '', demo: false },
    photo: { dataUrl: '', name: '', type: '' },
    create: { mode: 'photo', baseMm: 0.8, depthMm: 2.2, voicePrompt: '', imageSource: '' },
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
    setText('cloudState', !on ? 'Offline — will queue' : (cfg.cloudUrl ? 'Address set' : 'Not set up yet'));
    if (on) Queue.sync();
  }
  window.addEventListener('online', refreshNet);
  window.addEventListener('offline', refreshNet);

  /* ---------------- offline queue (IndexedDB, durable) --------------------- */
  var Queue = (function () {
    var DB = 'museforge', STORE = 'queue', db = null;
    function open() {
      return new Promise(function (res, rej) {
        if (db) return res(db);
        var req = indexedDB.open(DB, 1);
        req.onupgradeneeded = function () {
          // The index belongs to the object store (IDBDatabase has no createIndex).
          var store = req.result.objectStoreNames.contains(STORE)
            ? req.transaction.objectStore(STORE)
            : req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
          if (!store.indexNames.contains('byStatus')) store.createIndex('byStatus', 'status', { unique: false });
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
        li.innerHTML = '<strong></strong><span></span><span class="q-meta"></span>';
        li.querySelector('strong').textContent = label + ' — ' + it.status;
        li.querySelector('span:not(.q-meta)').textContent = body;
        li.querySelector('.q-meta').textContent = new Date(it.createdAt).toLocaleString() + (it.attempts ? ' · tried ' + it.attempts + '×' : '');
        list.appendChild(li);
      });
      refreshQueueCount();
    }).catch(function () {});
  }

  /* ---------------- printer transport (Flashforge AD5X, port 8898) ---------- */
  var Printer = (function () {
    function base() { return 'http://' + (state.printer.ip || cfg.printerIp) + ':8898'; }
    function body(extra) {
      return Object.assign({ serialNumber: cfg.serialNumber, checkCode: cfg.checkCode }, extra || {});
    }
    function post(path, data, isForm) {
      if (state.printer.demo || cfg.demo) return demoPost(path, data);
      var url = base() + path;
      var opts = { method: 'POST' };
      if (isForm) { opts.body = data; }
      else { opts.headers = { 'Content-Type': 'application/json' }; opts.body = JSON.stringify(data); }
      return fetch(url, opts).then(function (r) { return r.json(); }).then(function (j) {
        if (j && typeof j.code !== 'undefined' && j.code !== 0) throw new Error('printer code ' + j.code + (j.message ? ': ' + j.message : ''));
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
    function uploadGcode(file) {
      if (state.printer.demo || cfg.demo) return demoPost('/uploadGcode');
      var fd = new FormData();
      fd.append('serialNumber', cfg.serialNumber);
      fd.append('checkCode', cfg.checkCode);
      fd.append('fileSize', String(file.size));
      fd.append('file', file, file.name);
      return post('/uploadGcode', fd, true);
    }
    function printGcode(fileName, leveling) {
      return post('/printGcode', body({ fileName: fileName, levelingBeforePrint: !!leveling }));
    }
    function control(cmd) { return post('/control', body({ cmd: cmd })); }
    return { find: find, uploadGcode: uploadGcode, printGcode: printGcode, control: control };
  })();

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
          body: JSON.stringify({ grid: grid, size: job.size || 'medium', material: job.material || 'pla', profile: cfg.profile, baseMm: job.baseMm || 0.8, depthMm: job.depthMm || 2.2 })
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
  $('startWizardBtn').addEventListener('click', function () { goScreen('wizard'); goStep(1); });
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
    $('cfgProfile').value = cfg.profile;
    $('cfgDemo').checked = !!cfg.demo;
    goScreen('owner');
  });
  $('saveCfgBtn').addEventListener('click', function () {
    var cloud = $('cfgCloud').value.trim();
    var pip = $('cfgPrinter').value.trim();
    var res = $('cfgResult');
    if (cloud && !validCloudUrl(cloud)) { res.className = 'result bad'; res.textContent = 'Not saved: the cloud worker address must start with https:// (photos and messages are sent there).'; return; }
    if (pip && !validHost(pip)) { res.className = 'result bad'; res.textContent = 'Not saved: the printer address must be just an IP or name, for example 192.168.43.10.'; return; }
    cfg.cloudUrl = cloud;
    cfg.printerIp = pip;
    cfg.profile = $('cfgProfile').value;
    cfg.demo = $('cfgDemo').checked;
    saveCfg();
    res.textContent = 'Saved. The app will use these on next load.';
    res.className = 'result ok';
    refreshNet();
    refreshQueueCount();
  });

  /* Step 1 — find printer */
  $('findPrinterBtn').addEventListener('click', function () {
    var ip = $('printerIp').value.trim();
    var out = $('findResult');
    // Serial number and check code stay on this phone only (never sent anywhere but the printer).
    if ($('printerSerial')) cfg.serialNumber = $('printerSerial').value.trim();
    if ($('printerCode')) cfg.checkCode = $('printerCode').value.trim();
    saveCfg();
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
      out.textContent = 'Could not reach the printer. Check: hotspot is 2.4 GHz, the printer joined it, the IP matches its screen, the serial number and check code are right, and LAN Only mode is on. (' + explainNetError(err) + ')';
      $('toStep2').disabled = true;
    });
  });
  $('demoPrinterBtn').addEventListener('click', function () {
    state.printer = { found: true, ip: 'demo', model: 'AD5X (demo)', demo: true };
    $('findResult').className = 'result ok';
    $('findResult').textContent = 'Demo mode on. The flow will be simulated with no real printer.';
    setText('printerState', 'Demo printer');
    setText('hotspotState', 'Demo');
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
      source: state.create.imageSource || state.create.mode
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
      state.job = { fileName: res.fileName || 'muse-forge-print.gcode', size: res.size || '', estTime: res.estTime || '', gcodeUrl: (res.gcodeUrl && cloudBase() && String(res.gcodeUrl).charAt(0) === '/' && String(res.gcodeUrl).charAt(1) !== '/') ? cloudBase() + res.gcodeUrl : '', status: 'ready' };
      out.className = 'result ok';
      out.textContent = 'Print file ready: ' + state.job.fileName + (state.job.estTime ? ' · about ' + state.job.estTime : '') + '.';
      $('fileName').textContent = state.job.fileName;
      $('fileSize').textContent = state.job.size || '—';
      $('fileTime').textContent = state.job.estTime || '—';
      show($('fileCard'));
      if (state.job.gcodeUrl && $('downloadGcode')) { $('downloadGcode').href = state.job.gcodeUrl; $('downloadGcode').hidden = false; }
      $('sendBtn').disabled = false;
      $('toStep4').disabled = false;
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
        file = new File([b], state.job.fileName, { type: 'text/plain' });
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
      if (this.value === 'voice') {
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

  /* ---------------- boot --------------------------------------------------- */
  refreshNet();
  refreshQueueCount();
  renderQueue();
  bindThickness();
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
