/* Pleading Sanity Music — Shane's own audio files.
   Drives /music/index.html: renders tracks.json rows as big clickable play
   buttons (≥44px, aria-label "Play {title} by {artist}"), the sticky transport
   bar, seek, shuffle/repeat, a simple queue, and MediaSession lock-screen
   controls. Also renders Shane's playlist slots (YouTube / Sonos / Amazon Music)
   from /data/music-playlists.json as big themed buttons with an honest empty
   state when a URL is not filled. No external requests until a track is played.
   SVG-free text icons only. Evolution, not erasure. */
(function () {
  'use strict';
  if (document.getElementById('music-app-player-done')) return;
  var marker = document.createElement('meta');
  marker.id = 'music-app-player-done';
  document.head.appendChild(marker);

  var $ = function (id) { return document.getElementById(id); };
  var audio = $('track');
  var listEl = $('playlist');
  var emptyNote = $('empty-note');
  var nowTitle = $('now-title');
  var nowArtist = $('now-artist');
  var statusEl = $('player-status');
  var seek = $('seek');
  var btnPlay = $('play');
  var btnPrev = $('prev');
  var btnNext = $('next');
  var btnShuffle = $('shuffle');
  var btnRepeat = $('repeat');
  var btnQueue = $('queue-add');
  if (!audio || !listEl) return;

  function stopAudio() { audio.pause(); status('Stopped — press Play to continue.'); }
  document.addEventListener('ps-audio-stop', stopAudio);
  document.addEventListener('ps-audio-focus', function (e) { if (e.detail.source !== 'originals') stopAudio(); });
  var stopButton = $('stop-music');
  if (stopButton) stopButton.addEventListener('click', function () { document.dispatchEvent(new CustomEvent('ps-audio-stop')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.dispatchEvent(new CustomEvent('ps-audio-stop')); });
  audio.addEventListener('play', function () { document.dispatchEvent(new CustomEvent('ps-audio-focus', {detail:{source:'originals'}})); });
  var tracks = [];
  var index = 0;
  var queue = [];
  var shuffle = false;
  var repeat = false;
  var seekLock = false;

  function youtubeUrl(t) {
    if (!t) return '';
    if (t.youtube && /^[A-Za-z0-9_-]{6,}$/.test(t.youtube)) return 'https://youtu.be/' + t.youtube;
    var u = typeof t.url === 'string' ? t.url : '';
    if (/youtu\.?be|youtube\.com/i.test(u)) return u;
    return '';
  }
  function trackSrc(t) {
    if (!t) return '';
    var src = t.src || t.file || t.audio || t.mp3 || '';
    if (!src && t.url && !youtubeUrl(t)) src = t.url;
    return src || '';
  }
  function status(msg) { if (statusEl) statusEl.textContent = msg; }

  function renderList() {
    listEl.innerHTML = '';
    if (!tracks.length) return;
    for (var i = 0; i < tracks.length; i++) {
      (function (t, i) {
        var li = document.createElement('li');
        li.style.margin = '.4rem 0';
        var src = trackSrc(t);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.style.cssText = 'width:100%;min-height:48px;text-align:left;display:flex;align-items:center;gap:.7rem;padding:.6rem .9rem;border-radius:12px;border:1px solid ' + (src ? 'rgba(232,121,249,.45)' : 'rgba(148,163,184,.3)') + ';background:#111827;color:#e8eef7;font:inherit;cursor:' + (src ? 'pointer' : 'default') + ';';
        var icon = document.createElement('span');
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = src
          ? '<svg width="16" height="16" viewBox="0 0 24 24" style="display:block;flex:0 0 auto;"><polygon points="6 4 20 12 6 20 6 4" fill="#e879f9"/></svg>'
          : '<svg width="16" height="16" viewBox="0 0 24 24" style="display:block;flex:0 0 auto;"><line x1="5" y1="12" x2="19" y2="12" stroke="#64748b" stroke-width="2" stroke-linecap="round"/></svg>';
        icon.style.cssText = 'flex:0 0 auto;';
        var meta = document.createElement('span');
        meta.style.cssText = 'flex:1 1 auto;min-width:0;display:flex;flex-direction:column;';
        var ti = document.createElement('span');
        ti.textContent = t.title || 'Untitled track';
        ti.style.cssText = 'font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
        var ar = document.createElement('span');
        ar.textContent = t.artist || 'Shane Cooper';
        ar.style.cssText = 'font-size:.85rem;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
        meta.appendChild(ti); meta.appendChild(ar);
        btn.appendChild(icon); btn.appendChild(meta);
        if (src) {
          btn.setAttribute('aria-label', 'Play ' + (t.title || 'Untitled track') + ' by ' + (t.artist || 'Shane Cooper'));
          btn.addEventListener('click', function () { playIndex(i); });
        } else {
          btn.disabled = true;
          var yt = youtubeUrl(t);
          btn.setAttribute('aria-label', yt ? ((t.title || 'Untitled track') + ', official video on YouTube') : ((t.title || 'Untitled track') + ' has no audio file yet'));
          if (yt) {
            var watch = document.createElement('a');
            watch.href = yt;
            watch.target = '_blank';
            watch.rel = 'noopener noreferrer';
            watch.textContent = 'Watch official video';
            watch.style.cssText = 'display:inline-flex;align-items:center;min-height:48px;margin:.25rem 0 .25rem .5rem;font-weight:700;';
            li.dataset.watch = '1';
            li._watch = watch;
          }
        }
        if (i === index) {
          btn.style.borderColor = '#a855f7';
          btn.style.background = 'rgba(168,85,247,.12)';
          btn.setAttribute('aria-current', 'true');
        }
        li.appendChild(btn);
        if (li._watch) li.appendChild(li._watch);
        listEl.appendChild(li);
      })(tracks[i], i);
    }
  }

  function updateNow() {
    if (!tracks.length) return;
    var t = tracks[index];
    if (nowTitle) nowTitle.textContent = t ? (t.title || 'Untitled track') : 'Nothing playing';
    if (nowArtist) nowArtist.textContent = t ? (t.artist || 'Shane Cooper') : 'Shane Cooper';
    if (btnPlay) {
      var playing = !audio.paused && !audio.ended;
      btnPlay.querySelector('span').textContent = playing ? 'Pause' : 'Play';
      btnPlay.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }
    setMediaSession();
  }

  function setMediaSession() {
    var t = tracks[index];
    if (!('mediaSession' in navigator) || !t) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title || 'Untitled track',
        artist: t.artist || 'Shane Cooper',
        album: 'Pleading Sanity Music'
      });
      navigator.mediaSession.setActionHandler('play', function () { audio.play(); });
      navigator.mediaSession.setActionHandler('pause', function () { audio.pause(); });
      navigator.mediaSession.setActionHandler('previoustrack', function () { step(-1); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { step(1); });
    } catch (e) {}
  }

  function loadIndex(i, autoplay) {
    var t = tracks[i];
    if (!t || !trackSrc(t)) { status('This track has no audio file.'); return; }
    index = i;
    audio.src = trackSrc(t);
    audio.preload = 'metadata';
    renderList();
    updateNow();
    if (autoplay) {
      var p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(function () { status('Playing ' + (t.title || 'track') + '.'); })
         .catch(function () { status('Press Play to start.'); });
      }
    }
  }

  function playIndex(i) { loadIndex(i, true); }

  function pickShuffle(exclude) {
    var playable = [];
    for (var i = 0; i < tracks.length; i++) if (trackSrc(tracks[i]) && i !== exclude) playable.push(i);
    if (!playable.length) return exclude >= 0 ? exclude : -1;
    return playable[Math.floor(Math.random() * playable.length)];
  }

  function step(dir) {
    if (queue.length) {
      var next = queue.shift();
      playIndex(next);
      return;
    }
    if (!tracks.length) return;
    var ni;
    if (shuffle) { ni = pickShuffle(index); if (ni < 0) ni = index; }
    else { ni = (index + dir + tracks.length) % tracks.length; }
    playIndex(ni);
  }

  function aiPlayer() {
    return (window.PSRadio && window.PSRadio.ready && window.PSRadio.ready()) ? window.PSRadio : null;
  }
  function paintAiBar(detail) {
    if (tracks.length) return;
    detail = detail || {};
    var t = detail.track;
    if (nowTitle) nowTitle.textContent = t ? (t.title || 'P.S AI Playlist') : 'P.S AI Playlist';
    if (nowArtist) nowArtist.textContent = t ? (t.artist || 'Pleading Socially') : 'Press Play';
    if (btnPlay) {
      var span = btnPlay.querySelector('span');
      var playing = !!detail.playing;
      if (span) span.textContent = playing ? 'Pause' : 'Play';
      btnPlay.setAttribute('aria-pressed', playing ? 'true' : 'false');
      btnPlay.disabled = false;
    }
    if (seek && detail.duration && !seekLock) {
      seek.value = Math.round(((detail.time || 0) / detail.duration) * 1000);
    }
    if (detail.notice) status(detail.notice);
  }
  document.addEventListener('ps-radio', function (e) { paintAiBar(e.detail || {}); });

  if (btnPlay) btnPlay.addEventListener('click', function () {
    if (!tracks.length) {
      var r = aiPlayer();
      if (r && r.toggle) r.toggle();
      else status('The playlist is still loading. Try the P.S AI Playlist below.');
      return;
    }
    if (!audio.src) { loadIndex(index, true); return; }
    if (audio.paused) { audio.play().catch(function () { status('Press Play to start.'); }); }
    else { audio.pause(); }
  });
  if (btnPrev) btnPrev.addEventListener('click', function () {
    if (!tracks.length) { var r = aiPlayer(); if (r) r.prev(); return; }
    step(-1);
  });
  if (btnNext) btnNext.addEventListener('click', function () {
    if (!tracks.length) { var r = aiPlayer(); if (r) r.next(); return; }
    step(1);
  });
  if (btnShuffle) btnShuffle.addEventListener('click', function () {
    if (!tracks.length) {
      var r = aiPlayer();
      if (!r) return;
      r.setRadio(!r.isRadio());
      btnShuffle.setAttribute('aria-pressed', r.isRadio() ? 'true' : 'false');
      status(r.isRadio() ? 'Shuffle on. The P.S AI Playlist will mix.' : 'Shuffle off.');
      return;
    }
    shuffle = !shuffle;
    btnShuffle.setAttribute('aria-pressed', shuffle ? 'true' : 'false');
    status(shuffle ? 'Shuffle on.' : 'Shuffle off.');
  });
  if (btnRepeat) btnRepeat.addEventListener('click', function () {
    if (!tracks.length) {
      var r = aiPlayer();
      if (!r || !r.setRepeatOne) return;
      r.setRepeatOne(!r.isRepeatOne());
      var on = r.isRepeatOne();
      btnRepeat.setAttribute('aria-pressed', on ? 'true' : 'false');
      var span = btnRepeat.querySelector('span');
      if (span) span.textContent = on ? 'Repeat one' : 'Repeat';
      status(on ? 'Repeat one on.' : 'Repeat off.');
      return;
    }
    repeat = !repeat;
    btnRepeat.setAttribute('aria-pressed', repeat ? 'true' : 'false');
    status(repeat ? 'Repeat one on.' : 'Repeat off.');
  });
  if (btnQueue) btnQueue.addEventListener('click', function () {
    if (!tracks.length) {
      var r = aiPlayer();
      var cur = r && r.current && r.current();
      if (r && cur && r.enqueue) {
        r.enqueue(cur.id);
        status('Queued: ' + (cur.title || 'next track') + '.');
      }
      return;
    }
    var ni = shuffle ? pickShuffle(index) : (index + 1) % tracks.length;
    if (ni >= 0 && ni !== index) { queue.push(ni); status('Queued: ' + (tracks[ni].title || 'next track') + '.'); }
  });

  audio.addEventListener('play', updateNow);
  audio.addEventListener('pause', updateNow);
  audio.addEventListener('ended', function () {
    if (repeat) { audio.currentTime = 0; audio.play(); return; }
    step(1);
  });
  audio.addEventListener('timeupdate', function () {
    if (seekLock || !audio.duration) return;
    seek.value = Math.round((audio.currentTime / audio.duration) * 1000);
  });
  audio.addEventListener('loadedmetadata', function () {
    if (seek) seek.value = 0;
  });
  if (seek) {
    seek.addEventListener('input', function () { seekLock = true; });
    seek.addEventListener('change', function () {
      if (!tracks.length) {
        var el = document.getElementById('ps-app-audio');
        if (el && el.duration && window.PSRadio && window.PSRadio.seek) {
          window.PSRadio.seek((seek.value / 1000) * el.duration);
        }
        seekLock = false;
        return;
      }
      if (audio.duration) audio.currentTime = (seek.value / 1000) * audio.duration;
      seekLock = false;
    });
  }

  // ---------- playlist slots (YouTube / Sonos / Amazon Music) ----------
  var PLATFORMS = [
    { key: 'youtube_url', name: 'YouTube', accent: '#ff0000' },
    { key: 'sonos_url', name: 'Sonos', accent: '#e879f9' },
    { key: 'amazon_music_url', name: 'Amazon Music', accent: '#a855f7' }
  ];
  function ytNocookieUrl(url) {
    try {
      var list = url.match(/[?&]list=([A-Za-z0-9_-]+)/);
      if (list) return 'https://www.youtube-nocookie.com/embed/videoseries?list=' + list[1] + '&rel=0';
      var m = url.match(/(?:youtu\.be\/|\/embed\/|\/shorts\/|[?&]v=)([A-Za-z0-9_-]{11})/);
      if (m) return 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0';
      return null;
    } catch (e) { return null; }
  }
  function renderSlots(cfg) {
    var wrap = $('music-slots');
    if (!wrap) return;
    wrap.innerHTML = '';
    var title = document.createElement('h2');
    title.textContent = (cfg.label && cfg.label.trim()) ? cfg.label.trim() : "Shane's playlists";
    title.style.cssText = 'font-size:1.1rem;color:#e879f9;margin:1.2rem 0 .4rem;';
    wrap.appendChild(title);
    var intro = document.createElement('p');
    intro.className = 'note';
    intro.textContent = 'Open Shane\'s playlists in the official app. Sonos and Amazon Music cannot be embedded here — the button opens their app honestly.';
    wrap.appendChild(intro);
    for (var i = 0; i < PLATFORMS.length; i++) {
      (function (plat) {
        var url = (cfg[plat.key] || '').trim();
        if (!url) return; // Empty platforms stay hidden — no setup hints for visitors.
        var slot = document.createElement('div');
        slot.style.cssText = 'margin:.5rem 0;';
        if (plat.key === 'youtube_url') {
          var embedUrl = ytNocookieUrl(url);
          if (embedUrl) {
            var playHere = document.createElement('button');
            playHere.type = 'button';
            playHere.textContent = 'Play ' + plat.name + ' playlist here';
            playHere.setAttribute('aria-label', 'Play ' + plat.name + ' playlist inline (privacy-enhanced, no cookies)');
            playHere.style.cssText = 'width:100%;min-height:48px;margin-bottom:.4rem;border-radius:12px;border:1px solid rgba(232,121,249,.5);background:rgba(232,121,249,.12);color:#e8eef7;font:inherit;font-weight:700;cursor:pointer;';
            var frameWrap = document.createElement('div');
            frameWrap.hidden = true;
            playHere.addEventListener('click', function () {
              var open = frameWrap.hidden;
              if (open && !frameWrap.firstChild) {
                var f = document.createElement('iframe');
                f.src = embedUrl;
                f.title = plat.name + ' playlist (privacy-enhanced embed, no cookies)';
                f.loading = 'lazy';
                f.setAttribute('allow', 'encrypted-media; fullscreen; picture-in-picture');
                f.style.cssText = 'display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:12px;background:#000;';
                frameWrap.appendChild(f);
              }
              if (!open) frameWrap.textContent = '';
              frameWrap.hidden = !open;
              playHere.textContent = open ? 'Close inline player' : 'Play ' + plat.name + ' playlist here';
            });
            slot.appendChild(playHere); slot.appendChild(frameWrap);
          }
          var ytLink = document.createElement('a');
          ytLink.href = url; ytLink.target = '_blank'; ytLink.rel = 'noopener noreferrer';
          ytLink.textContent = 'Open on YouTube (new tab)';
          ytLink.setAttribute('aria-label', 'Open ' + plat.name + ' playlist on YouTube in a new tab');
          ytLink.style.cssText = 'display:inline-flex;align-items:center;min-height:44px;padding:.5rem 1rem;border-radius:12px;border:1px solid rgba(255,0,0,.5);color:#fca5a5;font-weight:700;text-decoration:none;';
          slot.appendChild(ytLink);
        } else {
          var ext = document.createElement('a');
          ext.href = url; ext.target = '_blank'; ext.rel = 'noopener noreferrer';
          var extLabel = plat.key === 'sonos_url' ? 'Open in Sonos app' : 'Open in Amazon Music';
          ext.textContent = extLabel;
          ext.setAttribute('aria-label', extLabel + ' (opens the official app or site, new tab)');
          ext.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:.5rem;min-height:48px;padding:.6rem 1rem;border-radius:12px;border:1px solid ' + plat.accent + ';background:rgba(0,0,0,.25);color:#e8eef7;font-weight:700;text-decoration:none;';
          var sub = document.createElement('div');
          sub.style.cssText = 'font-size:.78rem;color:#94a3b8;margin-top:.25rem;';
          sub.textContent = plat.key === 'sonos_url' ? 'Sonos cannot be embedded — this opens the Sonos app or site.' : 'Amazon Music cannot be embedded — this opens music.amazon.com.';
          slot.appendChild(ext); slot.appendChild(sub);
        }
        wrap.appendChild(slot);
      })(PLATFORMS[i]);
    }
  }

  // ---------- boot ----------
  fetch('/music/tracks.json', { cache: 'force-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      tracks = (j && Array.isArray(j.tracks)) ? j.tracks.filter(function (t) { return t && typeof t === 'object'; }) : [];
      if (!tracks.length) {
        if (emptyNote) emptyNote.textContent = ((j && j.note) ? j.note + ' ' : '') + 'Press Play to hear the P.S AI Playlist. It is labelled AI-generated and stays separate from Shane\'s own voice.';
        if (btnPlay) btnPlay.disabled = false;
        status('P.S AI Playlist is ready. Press Play.');
        paintAiBar({});
      } else {
        renderList();
        updateNow();
        status(tracks.length + ' track(s) ready. Tap a song or Play.');
      }
    })
    .catch(function () {
      if (emptyNote) emptyNote.textContent = 'Could not load the track list.';
      status('Track list unavailable.');
    });

  if (typeof fetch === 'function') {
    fetch('/data/music-playlists.json', { cache: 'force-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var cfg = { label: '', youtube_url: '', sonos_url: '', amazon_music_url: '' };
        if (j) { for (var k in cfg) { if (typeof j[k] === 'string') cfg[k] = j[k].trim(); } }
        renderSlots(cfg);
      })
      .catch(function () { renderSlots({ label: '', youtube_url: '', sonos_url: '', amazon_music_url: '' }); });
  } else {
    renderSlots({ label: '', youtube_url: '', sonos_url: '', amazon_music_url: '' });
  }
})();

/* R2 RADIO POLISH SHARD — share-button decoration for /music app tracks.
   Additive only. Adds data-ps-share attributes to each rendered track
   button; js/radio-share.js (loaded on /music/index.html) injects the
   actual share button. Re-scans on a timer for late renders. */
(function () {
  'use strict';
  try {
    var MUSIC_PAGE = 'https://pleadingsanity.co.uk/music/index.html';
    function decorate(btn) {
      if (!btn || btn.getAttribute('data-ps-share')) return;
      var spans = btn.querySelectorAll('span span');
      var title = '', artist = '';
      if (spans.length >= 1) title = (spans[0].textContent || '').trim();
      if (spans.length >= 2) artist = (spans[1].textContent || '').trim();
      btn.setAttribute('data-ps-share', 'song');
      if (title) btn.setAttribute('data-ps-title', title);
      if (artist) btn.setAttribute('data-ps-artist', artist);
      btn.setAttribute('data-ps-url', MUSIC_PAGE);
    }
    function scan() {
      var list = document.getElementById('playlist');
      if (!list) return;
      var btns = list.querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) decorate(btns[i]);
    }
    function boot() {
      scan();
      setInterval(scan, 1200);
      if ('MutationObserver' in window) {
        var list = document.getElementById('playlist');
        if (list) {
          var mo = new MutationObserver(scan);
          mo.observe(list, { childList: true, subtree: true });
        }
      }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  } catch (e) {}
})();
