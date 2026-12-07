/* P.S Radio — first-party music app player.
   Docked mini-player plus a tiny same-origin page swap so audio can
   keep playing while people browse. Full-page loads resume the saved
   position from localStorage (this browser only). No autoplay, no
   tracking, no libraries. Evolution, not erasure. */
(function () {
  'use strict';
  if (window.PSRadio) return;

  var CATALOG_URL = '/data/ps-playlists.json';
  var K_STATE = 'ps_radio_state';
  var K_RECENT = 'ps_radio_recent';
  var K_HIDDEN = 'ps_radio_hidden';
  var MAX_RECENT = 10;
  var SRC_OK = /^\/assets\/audio\/ps-ai\/[\w.-]+\.(?:mp3|m4a|ogg|opus|wav)$/i;

  var catalog = [];
  var playlists = [];
  var index = -1;
  var radioMode = false;
  var shuffleBag = [];
  var seekLock = false;
  var hidden = false;
  var ready = false;
  var audio = null;
  var root = null;
  var chip = null;
  var queue = [];
  var queueOpen = false;
  var queuePanel = null;
  var queueList = null;
  var repeatOne = false;
  var notice = '';
  var userVol = 0.85;
  var buddy = null;
  var DESK_KEY = 'ps-music-desk-v1';

  function desk() {
    try {
      var value = JSON.parse(localStorage.getItem(DESK_KEY) || '{}');
      return value && typeof value === 'object' ? value : {};
    } catch (e) { return {}; }
  }
  function deskSpeed() {
    var speed = Number(desk().speed);
    if (!isFinite(speed)) return 1;
    return Math.max(0.5, Math.min(1.5, speed));
  }
  function deskFade() {
    var fade = Number(desk().crossfade);
    if (!isFinite(fade) || fade <= 0) return 0;
    return Math.min(12, fade);
  }
  var failStreak = 0;

  function quietPath(p) {
    p = String(p || '');
    try { p = new URL(p, location.href).pathname; } catch (e) {}
    return /(?:^|\/)(crisis|login|signup|reset-password|support-us|supporter)(?:\.html)?$/i.test(p)
      || /(?:^|\/).*(?:payment|checkout)(?:-|[/.]|$)/i.test(p);
  }

  function readStore(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeStore(key, val) {
    try { localStorage.setItem(key, String(val)); } catch (e) {}
  }
  function readJson(key, fallback) {
    try {
      var v = JSON.parse(readStore(key, ''));
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJson(key, val) {
    try { writeStore(key, JSON.stringify(val)); } catch (e) {}
  }

  function playable(track) {
    return track && track.approved === true
      && typeof track.src === 'string' && SRC_OK.test(track.src)
      && typeof track.title === 'string' && track.title.length > 0;
  }

  function artClass(id) {
    var map = {
      'ps-ai-01': 'ps-art-01',
      'ps-ai-02': 'ps-art-02',
      'ps-ai-03': 'ps-art-03',
      'ps-ai-04': 'ps-art-04',
      'ps-ai-05': 'ps-art-05',
      'ps-ai-06': 'ps-art-06',
      'breaking-free-ai-guide': 'ps-art-07',
      'breaking-free-instrumental': 'ps-art-08'
    };
    return map[id] || 'ps-art-01';
  }

  function findTrack(id) {
    if (!id) return null;
    for (var i = 0; i < catalog.length; i++) if (catalog[i].id === id) return catalog[i];
    return null;
  }
  function findIndex(id) {
    for (var i = 0; i < catalog.length; i++) if (catalog[i].id === id) return i;
    return -1;
  }

  function current() {
    return index >= 0 ? catalog[index] : null;
  }

  function emit() {
    var t = current();
    var detail = {
      track: t,
      index: index,
      playing: !!(audio && !audio.paused && !audio.ended),
      time: audio ? audio.currentTime || 0 : 0,
      duration: audio && isFinite(audio.duration) ? audio.duration : 0,
      volume: userVol,
      radio: radioMode,
      repeatOne: repeatOne,
      notice: notice,
      recent: getRecent()
    };
    document.dispatchEvent(new CustomEvent('ps-radio', { detail: detail }));
    paintMini(detail);
    saveState();
  }

  function saveState() {
    var t = current();
    writeJson(K_STATE, {
      id: t ? t.id : '',
      time: audio ? Math.floor((audio.currentTime || 0) * 10) / 10 : 0,
      volume: userVol,
      radio: radioMode
    });
  }

  function getRecent() {
    var raw = readJson(K_RECENT, []);
    if (!Array.isArray(raw)) return [];
    var out = [];
    var seen = {};
    for (var i = 0; i < raw.length; i++) {
      var id = raw[i] && (raw[i].id || raw[i]);
      var t = findTrack(id);
      if (!t || seen[t.id]) continue;
      seen[t.id] = 1;
      out.push({
        id: t.id,
        title: t.title,
        artist: t.artist || 'Pleading Socially',
        label: t.label || (t.kind === 'human' ? "Shane's own voice" : 'AI-generated'),
        genre: t.genre || '',
        kind: t.kind || '',
        bpm: typeof t.bpm === 'number' ? t.bpm : null,
        src: t.src,
        at: raw[i].at || 0
      });
      if (out.length >= MAX_RECENT) break;
    }
    return out;
  }

  function remember(track) {
    if (!playable(track)) return;
    var list = getRecent().filter(function (x) { return x.id !== track.id; });
    list.unshift({ id: track.id, at: Date.now() });
    writeJson(K_RECENT, list.slice(0, MAX_RECENT));
  }

  function clearRecent() {
    try { localStorage.removeItem(K_RECENT); } catch (e) {}
    emit();
  }

  function coverPaths(track) {
    var full = track && typeof track.cover === 'string' ? track.cover : '';
    if (full.indexOf('/images/music/covers/') !== 0 || !/\.webp$/.test(full)) return null;
    return { full: full, small: full.replace(/\.webp$/, '-480.webp') };
  }
  function absoluteUrl(path) {
    try { return new URL(path, location.href).href; } catch (e) { return path; }
  }
  function coverImage(track, large) {
    var paths = coverPaths(track);
    if (!paths) return null;
    var img = document.createElement('img');
    img.alt = '';
    img.width = large ? 1200 : 480;
    img.height = img.width;
    img.decoding = 'async';
    img.src = large ? paths.full : paths.small;
    img.srcset = paths.small + ' 480w, ' + paths.full + ' 1200w';
    img.sizes = large ? '200px' : '48px';
    if (!large) img.loading = 'lazy';
    return img;
  }
  function paintCover(el, track, large) {
    if (!el) return;
    var paths = coverPaths(track);
    var want = paths ? (large ? paths.full : paths.small) : '';
    var old = typeof el.querySelector === 'function' ? el.querySelector('img') : null;
    if (!want) { if (old && old.remove) old.remove(); return; }
    if (old && old.getAttribute && old.getAttribute('src') === want) return;
    if (old && old.remove) old.remove();
    var img = coverImage(track, large);
    if (!img) return;
    if (typeof el.insertBefore === 'function' && el.firstChild) el.insertBefore(img, el.firstChild);
    else if (typeof el.appendChild === 'function') el.appendChild(img);
  }

  function setMediaSession(track, playing) {
    if (!('mediaSession' in navigator) || !track) return;
    try {
      var paths = coverPaths(track);
      var artwork = paths
        ? [
          { src: absoluteUrl(paths.small), sizes: '480x480', type: 'image/webp' },
          { src: absoluteUrl(paths.full), sizes: '1200x1200', type: 'image/webp' }
        ]
        : [{ src: absoluteUrl('/images/heroes/music-hero.webp'), sizes: '1024x576', type: 'image/webp' }];
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title + (track.label ? ' (' + track.label + ')' : ''),
        artist: track.artist || 'Pleading Socially',
        album: track.kind === 'human' ? "Pleading Socially - Shane's Voice" : 'P.S AI Playlist',
        artwork: artwork
      });
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch (e) {}
  }

  function bindMediaSession() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setActionHandler) return;
    try {
      navigator.mediaSession.setActionHandler('play', function () { play(); });
      navigator.mediaSession.setActionHandler('pause', function () { pause(); });
      navigator.mediaSession.setActionHandler('previoustrack', function () { prev(); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { next(); });
      navigator.mediaSession.setActionHandler('seekto', function (e) {
        if (audio && e && typeof e.seekTime === 'number') {
          audio.currentTime = e.seekTime;
          emit();
        }
      });
      navigator.mediaSession.setActionHandler('stop', function () { stop(); });
      navigator.mediaSession.setActionHandler('seekbackward', function (d) {
        var off = d && typeof d.seekOffset === 'number' ? d.seekOffset : 10;
        seek((audio ? audio.currentTime : 0) - off);
      });
      navigator.mediaSession.setActionHandler('seekforward', function (d) {
        var off = d && typeof d.seekOffset === 'number' ? d.seekOffset : 10;
        seek((audio ? audio.currentTime : 0) + off);
      });
    } catch (e) {}
  }

  function loadSrc(track, time) {
    if (!audio || !playable(track)) return;
    if (audio.getAttribute('data-id') !== track.id) {
      audio.src = track.src;
      audio.setAttribute('data-id', track.id);
      audio.preload = 'metadata';
    }
    if (typeof time === 'number' && time > 0) {
      var apply = function () {
        try { if (Math.abs((audio.currentTime || 0) - time) > 0.4) audio.currentTime = time; } catch (e) {}
        audio.removeEventListener('loadedmetadata', apply);
      };
      if (audio.readyState >= 1) apply();
      else audio.addEventListener('loadedmetadata', apply);
    }
  }

  function play(id, opts) {
    opts = opts || {};
    if (!opts.keepNotice) notice = '';
    if (id) {
      var i = findIndex(id);
      if (i < 0) {
        notice = 'That track is not in the library yet.';
        emit();
        return;
      }
      index = i;
    }
    var t = current();
    if (!t) {
      if (catalog.length) { index = 0; t = current(); }
      else return;
    }
    loadSrc(t, opts.time);
    if (audio) {
      audio.preload = 'auto';
      try { audio.playbackRate = deskSpeed(); } catch (e) {}
      if (!buddy) audio.volume = userVol;
    }
    remember(t);
    hidden = false;
    writeStore(K_HIDDEN, '0');
    document.dispatchEvent(new CustomEvent('ps-audio-focus', { detail: { source: 'ps-radio' } }));
    var req = audio.play();
    if (req && typeof req.catch === 'function') {
      req.catch(function (err) {
        var name = err && err.name;
        if (name === 'AbortError') return;
        if (name === 'NotAllowedError') {
          notice = 'Press Play to start. This browser blocked automatic playback.';
        } else {
          notice = "Couldn't play this track — check your connection and try again.";
        }
        emit();
      });
    }
    showBar();
    emit();
  }

  function pause() {
    if (audio) try { audio.pause(); } catch (e) {}
    emit();
  }

  function stop() {
    if (audio) {
      try { audio.pause(); } catch (e) {}
      try { audio.currentTime = 0; } catch (e) {}
    }
    emit();
  }

  function toggle() {
    if (audio && !audio.paused) pause();
    else play();
  }

  function refillBag(avoidId) {
    shuffleBag = catalog.map(function (t) { return t.id; });
    for (var i = shuffleBag.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = shuffleBag[i];
      shuffleBag[i] = shuffleBag[j];
      shuffleBag[j] = tmp;
    }
    if (avoidId && shuffleBag.length > 1 && shuffleBag[0] === avoidId) {
      shuffleBag.push(shuffleBag.shift());
    }
  }

  function next() {
    if (!radioMode && queue.length) {
      var queued = queue.shift();
      if (findTrack(queued)) {
        play(queued, { keepNotice: true });
        return;
      }
    }
    if (!catalog.length) return;
    if (radioMode) {
      if (!shuffleBag.length) refillBag(current() && current().id);
      var id = shuffleBag.shift();
      play(id, { keepNotice: true });
      return;
    }
    if (index < 0) { play(catalog[0].id, { keepNotice: true }); return; }
    play(catalog[(index + 1) % catalog.length].id, { keepNotice: true });
  }

  function prev() {
    if (!catalog.length) return;
    if (audio && audio.currentTime > 3) {
      try { audio.currentTime = 0; } catch (e) {}
      emit();
      return;
    }
    if (radioMode) {
      next();
      return;
    }
    if (index < 0) { play(catalog[0].id); return; }
    play(catalog[(index - 1 + catalog.length) % catalog.length].id);
  }

  function setRadio(on) {
    radioMode = !!on;
    if (radioMode) refillBag(current() && current().id);
    emit();
  }

  function setRepeatOne(on) {
    repeatOne = !!on;
    emit();
  }

  function peekNextId() {
    if (!catalog.length) return '';
    if (radioMode) {
      if (!shuffleBag.length) return catalog[(index + 1) % catalog.length].id;
      return shuffleBag[0];
    }
    if (index < 0) return catalog[0].id;
    return catalog[(index + 1) % catalog.length].id;
  }

  function setVolume(v) {
    v = Math.max(0, Math.min(1, Number(v)));
    if (!isFinite(v)) v = 0.85;
    userVol = v;
    if (audio && !buddy) audio.volume = v;
    emit();
  }

  function seek(t) {
    if (!audio || !isFinite(t)) return;
    var max = isFinite(audio.duration) ? audio.duration : t;
    try { audio.currentTime = Math.max(0, Math.min(max, t)); } catch (e) {}
    emit();
  }

  function enqueue(id) {
    var t = findTrack(id);
    if (!playable(t)) return;
    if (queue.indexOf(t.id) !== -1) return;
    queue.push(t.id);
    emit();
  }

  function removeFromQueue(id) {
    queue = queue.filter(function (item) { return item !== id; });
    emit();
  }

  function clearQueue() {
    queue = [];
    emit();
  }

  function queueTracks() {
    var out = [];
    for (var i = 0; i < queue.length; i++) {
      var t = findTrack(queue[i]);
      if (t) out.push(t);
    }
    return out;
  }

  function originOf(track) {
    if (window.PSDiscover && window.PSDiscover.badge) return window.PSDiscover.badge(track);
    var ai = !!(track && (track.kind === 'ai' || /ai-generated/i.test(track.label || '')));
    if (track && track.kind === 'human') ai = false;
    return ai
      ? { text: 'AI', cls: 'ps-origin-badge ps-badge-ai ps-mini-badge', name: 'AI-generated' }
      : { text: 'Human', cls: 'ps-origin-badge ps-badge-human ps-mini-badge', name: "Shane's voice" };
  }

  function svg(path) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + path + '" fill="currentColor"/></svg>';
  }
  var ICO_PLAY = 'M8 5v14l11-7z';
  var ICO_PAUSE = 'M6 5h4v14H6zm8 0h4v14h-4z';
  var ICO_PREV = 'M6 6h2v12H6zm3.5 6 8.5 6V6z';
  var ICO_NEXT = 'M16 6h2v12h-2zM6 18V6l8.5 6z';
  var ICO_CLOSE = 'M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function formatTime(s) {
    if (!isFinite(s) || s < 0) return '0:00';
    s = Math.floor(s);
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function stackBottom() {
    var bottom = 0;
    var dock = document.querySelector('.ps-dock');
    if (dock) {
      var ds = window.getComputedStyle(dock);
      if (ds.display !== 'none' && (ds.position === 'fixed' || ds.position === 'sticky')) {
        bottom += dock.getBoundingClientRect().height + (parseFloat(ds.bottom) || 0);
      }
    }
    var foot = document.querySelector('.ps-crisis-footer, .crisis-strip');
    if (foot) {
      var fs = window.getComputedStyle(foot);
      if (fs.position === 'fixed' || fs.position === 'sticky') {
        var vis = fs.display !== 'none' && fs.visibility !== 'hidden';
        if (vis) bottom += foot.getBoundingClientRect().height;
      }
    }
    return bottom;
  }

  function layoutStack() {
    var bottom = stackBottom();
    var height = 0;
    if (root && root.classList.contains('is-on')) {
      height = root.getBoundingClientRect().height || 64;
    } else if (chip && chip.classList.contains('is-on')) {
      height = chip.getBoundingClientRect().height || 44;
    }
    document.documentElement.style.setProperty('--ps-app-bottom', bottom + 'px');
    document.documentElement.style.setProperty('--ps-app-player-height', height + 'px');
    document.documentElement.style.setProperty('--ps-app-stack', (bottom + height) + 'px');
  }

  function showBar() {
    if (quietPath(location.href)) {
      if (root) root.classList.remove('is-on');
      if (chip) chip.classList.remove('is-on');
      document.body.classList.remove('ps-app-player-on');
      layoutStack();
      return;
    }
    hidden = readStore(K_HIDDEN, '0') === '1';
    if (hidden) {
      if (root) root.classList.remove('is-on');
      if (chip) chip.classList.add('is-on');
      document.body.classList.add('ps-app-player-on');
    } else if (current()) {
      if (root) root.classList.add('is-on');
      if (chip) chip.classList.remove('is-on');
      document.body.classList.add('ps-app-player-on');
    }
    layoutStack();
  }

  function hideBar() {
    hidden = true;
    writeStore(K_HIDDEN, '1');
    showBar();
  }

  function unhideBar() {
    hidden = false;
    writeStore(K_HIDDEN, '0');
    showBar();
  }

  function paintMini(detail) {
    if (!root) return;
    var t = detail.track;
    var title = root.querySelector('.ps-mini-title');
    var sub = root.querySelector('.ps-mini-sub');
    var art = root.querySelector('.ps-art');
    var playBtn = root.querySelector('.ps-mini-play');
    var seek = root.querySelector('.ps-mini-seek input');
    var vol = root.querySelector('.ps-mini-vol input');
    if (title) title.textContent = t ? t.title : 'P.S Radio';
    if (sub) sub.textContent = t
      ? ((t.artist || 'Pleading Socially') + ' · ' + (t.label || 'AI-generated'))
      : 'Press play when you are ready';
    if (art) {
      art.className = 'ps-art ' + artClass(t && t.id);
      paintCover(art, t, false);
    }
    var miniBadge = root.querySelector('.ps-mini-badge');
    if (miniBadge) {
      if (t) {
        var origin = originOf(t);
        miniBadge.className = origin.cls + ' ps-mini-badge';
        miniBadge.textContent = origin.text;
        miniBadge.setAttribute('aria-label', origin.name);
        miniBadge.hidden = false;
      } else {
        miniBadge.hidden = true;
        miniBadge.textContent = '';
      }
    }
    if (playBtn) {
      playBtn.innerHTML = detail.playing ? svg(ICO_PAUSE) : svg(ICO_PLAY);
      playBtn.setAttribute('aria-label', detail.playing ? 'Pause' : 'Play');
      playBtn.setAttribute('aria-pressed', detail.playing ? 'true' : 'false');
    }
    if (seek && !seekLock) {
      seek.max = detail.duration ? String(Math.floor(detail.duration)) : '0';
      seek.value = String(Math.floor(detail.time || 0));
    }
    if (vol && document.activeElement !== vol) vol.value = String(Math.round((detail.volume || 0) * 100));
    if (root.hasAttribute('aria-label')) {
      root.setAttribute('aria-label', t ? ('Now playing: ' + t.title) : 'P.S Radio player');
    }
    setMediaSession(t, detail.playing);
    paintQueue();
    showBar();
  }

  function paintQueue() {
    if (!queuePanel || !queueList) return;
    queuePanel.hidden = !queueOpen;
    var qbtn = root && root.querySelector('.ps-mini-queue-btn');
    if (qbtn) {
      qbtn.setAttribute('aria-pressed', queueOpen ? 'true' : 'false');
      qbtn.setAttribute('aria-label', queueOpen ? 'Hide queue' : 'Show queue');
    }
    var sig = queue.join(',');
    if (queueList.getAttribute('data-sig') === sig) return;
    queueList.setAttribute('data-sig', sig);
    queueList.textContent = '';
    if (!queue.length) {
      queueList.appendChild(el('li', 'ps-mini-queue-empty', 'The queue is empty.'));
      return;
    }
    queue.forEach(function (id) {
      var track = findTrack(id);
      if (!track) return;
      var li = el('li', 'ps-mini-queue-item');
      var origin = originOf(track);
      li.appendChild(el('span', origin.cls, origin.text));
      li.appendChild(el('span', 'ps-mini-queue-title', track.title));
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = 'Remove';
      rm.setAttribute('aria-label', 'Remove ' + track.title + ' from queue');
      rm.addEventListener('click', function () { removeFromQueue(id); });
      li.appendChild(rm);
      queueList.appendChild(li);
    });
  }

  function bindKeys() {
    document.addEventListener('keydown', function (ev) {
      if (!ev || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var t = ev.target;
      var tag = t && t.tagName ? t.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;
      var inside = !!(t && t.closest && (t.closest('#ps-app-player') || t.closest('#ps-app-transport') || t.closest('#ps-app')));
      var music = !!document.getElementById('ps-app');
      var bodyKey = music && (t === document.body || t === document.documentElement);
      if (ev.key === ' ' || ev.key === 'Spacebar') {
        if (tag === 'button' || tag === 'a' || tag === 'summary') return;
        if (!inside && !bodyKey) return;
        ev.preventDefault();
        toggle();
        return;
      }
      if (!inside && !bodyKey) return;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        if (!inside) return;
        ev.preventDefault();
        seek((audio ? audio.currentTime : 0) + (ev.key === 'ArrowRight' ? 5 : -5));
        return;
      }
      if (ev.key === 'n' || ev.key === 'N') { ev.preventDefault(); next(); }
      else if (ev.key === 'p' || ev.key === 'P') { ev.preventDefault(); prev(); }
      else if (ev.key === 'q' || ev.key === 'Q') {
        ev.preventDefault();
        queueOpen = !queueOpen;
        paintQueue();
      }
    });
  }

  function buildMini() {
    if (root) return;
    audio = document.createElement('audio');
    audio.id = 'ps-app-audio';
    audio.preload = 'metadata';
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audio.setAttribute('controlslist', 'nodownload');

    root = el('div', '');
    root.id = 'ps-app-player';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', 'P.S Radio player');

    var bar = el('div', 'ps-mini');
    var art = el('div', 'ps-art');
    art.setAttribute('aria-hidden', 'true');
    var meta = el('div', 'ps-mini-meta');
    var title = el('div', 'ps-mini-title', 'P.S Radio');
    var miniBadge = el('span', 'ps-origin-badge ps-mini-badge');
    miniBadge.hidden = true;
    var sub = el('div', 'ps-mini-sub', 'Press play when you are ready');
    meta.appendChild(title);
    meta.appendChild(miniBadge);
    meta.appendChild(sub);

    var controls = el('div', 'ps-mini-controls');
    function btn(cls, label, icon, fn) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.setAttribute('aria-label', label);
      b.innerHTML = svg(icon);
      b.addEventListener('click', fn);
      return b;
    }
    controls.appendChild(btn('', 'Previous track', ICO_PREV, function () { prev(); }));
    controls.appendChild(btn('ps-mini-play', 'Play', ICO_PLAY, function () { toggle(); }));
    controls.appendChild(btn('', 'Next track', ICO_NEXT, function () { next(); }));
    var queueBtn = document.createElement('button');
    queueBtn.type = 'button';
    queueBtn.className = 'ps-mini-queue-btn';
    queueBtn.textContent = 'Queue';
    queueBtn.setAttribute('aria-label', 'Show queue');
    queueBtn.setAttribute('aria-pressed', 'false');
    queueBtn.setAttribute('aria-controls', 'ps-mini-queue');
    queueBtn.addEventListener('click', function () {
      queueOpen = !queueOpen;
      paintQueue();
    });
    controls.appendChild(queueBtn);

    var seekWrap = el('div', 'ps-mini-seek');
    var seekInput = document.createElement('input');
    seekInput.type = 'range';
    seekInput.min = '0';
    seekInput.max = '0';
    seekInput.value = '0';
    seekInput.setAttribute('aria-label', 'Seek');
    seekInput.addEventListener('pointerdown', function () { seekLock = true; });
    seekInput.addEventListener('pointerup', function () { seekLock = false; });
    seekInput.addEventListener('change', function () {
      seekLock = false;
      if (!audio) return;
      try { audio.currentTime = Number(seekInput.value) || 0; } catch (e) {}
      emit();
    });
    seekWrap.appendChild(seekInput);

    var volWrap = el('div', 'ps-mini-vol');
    var vol = document.createElement('input');
    vol.type = 'range';
    vol.min = '0';
    vol.max = '100';
    vol.value = '85';
    vol.setAttribute('aria-label', 'Volume');
    vol.addEventListener('input', function () { setVolume(Number(vol.value) / 100); });
    volWrap.appendChild(vol);

    var open = document.createElement('a');
    open.href = '/music/';
    open.className = 'ps-mini-open';
    open.textContent = 'Music';

    var hide = btn('', 'Hide player', ICO_CLOSE, function () { hideBar(); });

    bar.appendChild(art);
    bar.appendChild(meta);
    bar.appendChild(controls);
    bar.appendChild(seekWrap);
    bar.appendChild(volWrap);
    bar.appendChild(open);
    bar.appendChild(hide);
    queuePanel = el('div', 'ps-mini-queue');
    queuePanel.id = 'ps-mini-queue';
    queuePanel.hidden = true;
    queuePanel.appendChild(el('p', 'ps-mini-queue-note', 'Queue for this tab only. Adding a track does not start playback.'));
    queueList = el('ol', 'ps-mini-queue-list');
    queuePanel.appendChild(queueList);
    root.appendChild(audio);
    root.appendChild(bar);
    root.appendChild(queuePanel);

    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'ps-mini-chip';
    chip.setAttribute('aria-label', 'Show P.S Radio player');
    chip.textContent = 'P.S Radio';
    chip.addEventListener('click', function () { unhideBar(); });

    document.body.appendChild(root);
    document.body.appendChild(chip);

    audio.addEventListener('play', function () {
      document.dispatchEvent(new CustomEvent('ps-audio-focus', { detail: { source: 'ps-radio' } }));
      emit();
    });
    audio.addEventListener('pause', emit);
    audio.addEventListener('timeupdate', function () {
      if (seekLock) return;
      var fade = deskFade();
      if (fade && audio && isFinite(audio.duration) && !repeatOne && desk().autoplayNext !== false) {
        var left = audio.duration - audio.currentTime;
        if (!buddy && left < fade && left > 0.2) {
          var nextId = peekNextId();
          var upcoming = findTrack(nextId);
          if (upcoming && upcoming.id !== (current() && current().id)) {
            buddy = new Audio();
            buddy.preload = 'auto';
            buddy.src = upcoming.src;
            buddy.volume = 0;
            buddy._id = upcoming.id;
            var started = buddy.play();
            if (started && typeof started.catch === 'function') started.catch(function () { buddy = null; });
          }
        }
        if (buddy) {
          var progress = 1 - Math.max(0, Math.min(1, left / fade));
          audio.volume = userVol * (1 - progress);
          buddy.volume = userVol * progress;
        }
      }
      emit();
    });
    audio.addEventListener('playing', function () {
      failStreak = 0;
    });
    audio.addEventListener('error', function () {
      var t = current();
      var title = t && t.title ? t.title : 'This track';
      notice = title + ' did not load. Skipping to the next track.';
      failStreak += 1;
      if (!catalog.length || failStreak > catalog.length) {
        notice = 'No track in this playlist could play right now.';
        emit();
        return;
      }
      emit();
      next();
    });
    audio.addEventListener('ended', function () {
      if (repeatOne) {
        try { audio.currentTime = 0; } catch (e) {}
        var req = audio.play();
        if (req && typeof req.catch === 'function') req.catch(function () { emit(); });
        return;
      }
      if (buddy && buddy._id) {
        var handoff = buddy._id;
        var at = buddy.currentTime || 0;
        try { buddy.pause(); } catch (e) {}
        buddy = null;
        audio.volume = userVol;
        play(handoff, { time: at, keepNotice: true });
        return;
      }
      if (desk().autoplayNext === false) {
        notice = 'Autoplay next is off.';
        emit();
        return;
      }
      next();
    });
    audio.addEventListener('volumechange', function () { saveState(); });
    audio.addEventListener('loadedmetadata', emit);

    document.addEventListener('ps-music-desk', function () {
      if (audio) { try { audio.playbackRate = deskSpeed(); } catch (e) {} }
    });
    document.addEventListener('ps-audio-stop', function () { pause(); });
    document.addEventListener('ps-audio-focus', function (e) {
      if (!e || !e.detail || e.detail.source === 'ps-radio') return;
      pause();
    });
    window.addEventListener('pagehide', saveState);
    window.addEventListener('beforeunload', saveState);
    window.addEventListener('resize', layoutStack);
    bindMediaSession();
    bindKeys();
  }

  function restore() {
    var state = readJson(K_STATE, null);
    if (state && typeof state.volume === 'number') userVol = state.volume;
    if (audio) audio.volume = userVol;
    if (state && state.radio) radioMode = true;
    if (state && state.id && findTrack(state.id)) {
      index = findIndex(state.id);
      loadSrc(current(), state.time || 0);
      showBar();
    }
    emit();
  }

  /* ---------- tiny same-origin pjax ---------- */
  function sameOrigin(url) {
    try {
      var u = new URL(url, location.href);
      return u.origin === location.origin;
    } catch (e) { return false; }
  }

  function shouldIntercept(a, ev) {
    if (!a || ev.defaultPrevented) return false;
    if (ev.button && ev.button !== 0) return false;
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return false;
    if (a.hasAttribute('download') || a.target && a.target !== '' && a.target !== '_self') return false;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#') return false;
    if (href.slice(0, 7) === 'mailto:' || href.slice(0, 4) === 'tel:' || href.slice(0, 4) === 'sms:') return false;
    if (!sameOrigin(href)) return false;
    var u = new URL(href, location.href);
    if (u.pathname === location.pathname && u.search === location.search && u.hash) return false;
    if (excludedFile(u.pathname)) return false;
    if (quietPath(u.href)) return false;
    if (/\.(?:pdf|zip|mp3|mp4|jpg|jpeg|png|webp|svg|gif|json|css|js)$/i.test(u.pathname)) return false;
    return true;
  }

  function excludedFile(pathname) {
    return quietPath(pathname);
  }

  function pickMain(doc) {
    return doc.getElementById('main') || doc.querySelector('main');
  }

  function swapPage(url, html, push) {
    var parsed = new DOMParser().parseFromString(html, 'text/html');
    var nextMain = pickMain(parsed);
    var curMain = pickMain(document);
    if (!nextMain || !curMain) {
      location.href = url;
      return;
    }
    curMain.replaceWith(nextMain);
    document.title = parsed.title || document.title;
    if (parsed.body && parsed.body.className != null) {
      var keep = [];
      if (document.body.classList.contains('ps-app-player-on')) keep.push('ps-app-player-on');
      if (document.body.classList.contains('ps-no-dock')) keep.push('ps-no-dock');
      document.body.className = parsed.body.className;
      keep.forEach(function (c) { document.body.classList.add(c); });
    }
    var desc = parsed.querySelector('meta[name="description"]');
    var curDesc = document.querySelector('meta[name="description"]');
    if (desc && curDesc) curDesc.setAttribute('content', desc.getAttribute('content') || '');
    /* Bring in new same-origin stylesheets not already present. */
    var links = parsed.querySelectorAll('link[rel="stylesheet"]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href');
      if (!href) continue;
      var abs = new URL(href, url).pathname;
      var exists = false;
      var have = document.querySelectorAll('link[rel="stylesheet"]');
      for (var j = 0; j < have.length; j++) {
        try { if (new URL(have[j].href, location.href).pathname === abs) exists = true; } catch (e) {}
      }
      if (!exists) {
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = href;
        document.head.appendChild(l);
      }
    }
    /* Load page scripts that are not already on the document (skip ourselves). */
    var scripts = parsed.querySelectorAll('script[src]');
    for (var s = 0; s < scripts.length; s++) {
      var src = scripts[s].getAttribute('src');
      if (!src) continue;
      if (/ps-radio-persist\.js/.test(src)) continue;
      var srcPath = new URL(src, url).pathname;
      if (document.querySelector('script[src="' + src + '"], script[src="' + srcPath + '"]')) continue;
      var ns = document.createElement('script');
      ns.src = src;
      if (scripts[s].type) ns.type = scripts[s].type;
      if (scripts[s].defer) ns.defer = true;
      document.body.appendChild(ns);
    }
    if (push) history.pushState({ psRadio: true }, '', url);
    var hash = new URL(url, location.href).hash;
    if (hash && document.querySelector(hash)) document.querySelector(hash).scrollIntoView();
    else window.scrollTo(0, 0);
    layoutStack();
    document.dispatchEvent(new CustomEvent('ps:navigate', { detail: { url: url } }));
  }

  function navigate(url, push) {
    if (quietPath(url) || !sameOrigin(url)) {
      location.href = url;
      return;
    }
    fetch(url, { credentials: 'same-origin', headers: { 'X-PS-Radio': '1' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var type = r.headers.get('content-type') || '';
        if (type && type.indexOf('text/html') === -1) throw new Error('not html');
        return r.text();
      })
      .then(function (html) { swapPage(url, html, push !== false); })
      .catch(function () { location.href = url; });
  }

  function bindPjax() {
    document.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('a') : null;
      if (!shouldIntercept(a, ev)) return;
      ev.preventDefault();
      navigate(a.href, true);
    });
    window.addEventListener('popstate', function () {
      navigate(location.href, false);
    });
  }

  var api = {
    play: play,
    pause: pause,
    stop: stop,
    toggle: toggle,
    next: next,
    prev: prev,
    seek: seek,
    setVolume: setVolume,
    setRadio: setRadio,
    isRadio: function () { return radioMode; },
    setRepeatOne: setRepeatOne,
    isRepeatOne: function () { return repeatOne; },
    current: current,
    catalog: function () { return catalog.slice(); },
    playlists: function () { return playlists; },
    getRecent: getRecent,
    clearRecent: clearRecent,
    enqueue: enqueue,
    removeFromQueue: removeFromQueue,
    clearQueue: clearQueue,
    queue: queueTracks,
    artClass: artClass,
    coverImage: coverImage,
    paintCover: paintCover,
    playable: playable,
    formatTime: formatTime,
    ready: function () { return ready; },
    shouldIntercept: shouldIntercept,
    quietPath: quietPath
  };
  window.PSRadio = api;

  function boot(data) {
    playlists = (data && data.playlists) || [];
    catalog = [];
    playlists.forEach(function (list) {
      (list.tracks || []).forEach(function (t) {
        if (playable(t)) {
          var copy = {};
          for (var k in t) if (Object.prototype.hasOwnProperty.call(t, k)) copy[k] = t[k];
          copy.playlistId = list.id;
          copy.kind = list.kind;
          catalog.push(copy);
        }
      });
    });
    buildMini();
    restore();
    var deepTrack = '';
    try { deepTrack = new URLSearchParams(location.search).get('track') || ''; } catch (e) { deepTrack = ''; }
    if (deepTrack && findTrack(deepTrack)) {
      index = findIndex(deepTrack);
      loadSrc(current(), 0);
      notice = 'Ready — press play. A shared link never starts the sound.';
      showBar();
    }
    bindPjax();
    ready = true;
    document.dispatchEvent(new CustomEvent('ps-radio-ready'));
    emit();
    layoutStack();
  }

  function start() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startOnce);
    } else {
      startOnce();
    }
  }
  var started = false;
  function startOnce() {
    if (started) return;
    started = true;
    fetch(CATALOG_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(boot)
      .catch(function () { boot({ playlists: [] }); });
  }
  start();
})();
