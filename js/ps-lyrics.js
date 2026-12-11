/* P.S Lyrics — shows the words for the track now playing on /music.
   Reads /data/music-lyrics.json, keyed by the audio filename without
   its extension (e.g. "ps-ai-03-still-standing"). The player knows
   tracks by their playlist id (e.g. "ps-ai-03"), so the key is taken
   from the track's own audio src, never guessed from the title.
   If the file is missing, the track has no entry, or lyrics is null,
   the panel says "Lyrics coming soon" and the player is never
   touched. No lyrics are written here — the words come only from
   that data file. No autoplay, no network until the panel exists. */
(function () {
  'use strict';
  var URL = '/data/music-lyrics.json';
  var data = null;
  var tried = false;
  var currentKey = '';

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  // "https://…/assets/audio/ps-ai/ps-ai-03-still-standing.mp3?x=1"
  // -> "ps-ai-03-still-standing". Returns '' for anything else.
  function keyFromSrc(src) {
    try {
      var s = String(src || '').split('?')[0].split('#')[0];
      var base = s.split('/').pop() || '';
      var m = base.match(/^(.+)\.(mp3|m4a|ogg|opus|wav)$/i);
      return m ? m[1] : '';
    } catch (e) { return ''; }
  }
  function load() {
    if (tried) return Promise.resolve(data);
    tried = true;
    if (typeof fetch !== 'function') { data = null; return Promise.resolve(null); }
    return fetch(URL, { cache: 'force-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { data = (j && typeof j === 'object') ? j : null; return data; })
      .catch(function () { data = null; return null; });
  }
  function entryFor(key) {
    if (!key || !data || !data.tracks || typeof data.tracks !== 'object') return null;
    var e = data.tracks[key];
    if (!e || !Array.isArray(e.lyrics) || !e.lyrics.length) return null;
    return e;
  }
  function paint(key, title) {
    var body = $('ps-lyrics-body');
    var trackEl = $('ps-lyrics-track');
    var panel = $('ps-lyrics');
    if (!body || !panel) return;
    if (title && trackEl) trackEl.textContent = '— ' + title;
    body.textContent = '';
    var entry = entryFor(key);
    if (!entry) {
      body.appendChild(el('p', 'note', 'Lyrics coming soon.'));
      return;
    }
    entry.lyrics.forEach(function (section) {
      if (!section || !Array.isArray(section.lines)) return;
      var block = el('div', 'ps-lyric-section');
      if (section.label) block.appendChild(el('p', 'ps-lyric-label', String(section.label)));
      section.lines.forEach(function (line) {
        block.appendChild(el('p', 'ps-lyric-line', String(line == null ? '' : line)));
      });
      body.appendChild(block);
    });
    if (!body.childNodes.length) body.appendChild(el('p', 'note', 'Lyrics coming soon.'));
  }
  // Public: show the lyrics for one playlist track id (or a src).
  // Safe to call before the data has loaded — it paints when ready.
  function show(trackOrSrc, title) {
    var key = keyFromSrc(trackOrSrc);
    if (!key && trackOrSrc && String(trackOrSrc).indexOf('/') === -1) {
      // A bare playlist id (e.g. "ps-ai-03") has no filename to key on;
      // resolve it through the radio catalog's src when we can.
      try {
        var r = window.PSRadio;
        var cat = r && r.catalog ? r.catalog() : [];
        for (var i = 0; i < cat.length; i++) {
          if (cat[i] && cat[i].id === trackOrSrc) { key = keyFromSrc(cat[i].src); title = title || cat[i].title; break; }
        }
      } catch (e) {}
    }
    currentKey = key || '';
    load().then(function () { paint(currentKey, title || ''); });
    var panel = $('ps-lyrics');
    if (panel) panel.open = true;
    var body = $('ps-lyrics-body');
    if (body && !body.childNodes.length) body.appendChild(el('p', 'note', 'Lyrics coming soon.'));
  }
  // Follow the player: every ps-radio event carries the current track.
  document.addEventListener('ps-radio', function (e) {
    var t = (e.detail || {}).track;
    if (!t) return;
    var key = keyFromSrc(t.src);
    if (key === currentKey) return;
    currentKey = key;
    load().then(function () { paint(currentKey, t.title || ''); });
  });
  // Inject the panel's own styles once (dark purple-pink, Shane's direction).
  (function injectStyles() {
    if (document.getElementById('ps-lyrics-styles')) return;
    var s = document.createElement('style');
    s.id = 'ps-lyrics-styles';
    s.textContent =
      '.ps-lyrics{margin:.8rem 0;border:1px solid rgba(232,143,184,.35);border-radius:12px;padding:.6rem .9rem;background:rgba(20,10,32,.5);}' +
      '.ps-lyrics summary{cursor:pointer;font-weight:700;color:#f5e6ff;min-height:44px;display:flex;align-items:center;gap:.5rem;}' +
      '.ps-lyrics-body{margin-top:.5rem;}' +
      '.ps-lyric-label{color:#e879f9;font-weight:700;margin:.7rem 0 .2rem;}' +
      '.ps-lyric-line{margin:.15rem 0;color:#f0e6f8;white-space:pre-wrap;}';
    (document.head || document.documentElement).appendChild(s);
  })();
  window.PSLyrics = { show: show, keyFromSrc: keyFromSrc, load: load };
})();
