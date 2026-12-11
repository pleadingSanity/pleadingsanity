/* Profile playlist player — plays a member's profile playlist on
   their /@username page (member.html) and on their own profile page
   (profile.html). Contract (agreed with the profiles worker):
   GET /api/profiles/:username/space returns { ok, space } where
   space.playlist is an array of track ids from /data/ps-playlists.json
   (the same ids the music page plays, e.g. "ps-ai-03"). The backend
   keeps that field on the member's space (see the playlist note in
   js/ps-user-playlists.js). On profile.html there is no username in
   the URL, so this file falls back to GET /api/me/space (the signed-in
   member's own space) — profile.html is only viewable signed in, so
   that call is expected to succeed. This file only renders into the
   <div id="ps-profile-playlist"> container the profiles worker adds.
   One plain <audio> element, no Web Audio, no autoplay: the player
   loads ready and starts on one tap, because browsers block sound
   before a gesture. Track rows are clickable; ended moves to the
   next track in the list and stops after the last one. */
(function () {
  'use strict';
  var CATALOG_URL = '/data/ps-playlists.json';
  var USERNAME_OK = /^[a-z0-9_]{3,24}$/i;
  var SRC_OK = /^\/assets\/audio\/ps-ai\/[\w.-]+\.(?:mp3|m4a|ogg|opus|wav)$/i;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  // Self-contained styles: profile.html does not load the music page
  // CSS, so the player brings its own (dark purple-pink, Shane's
  // direction). Injected once.
  (function injectStyles() {
    if (document.getElementById('ps-profile-playlist-styles')) return;
    var s = document.createElement('style');
    s.id = 'ps-profile-playlist-styles';
    s.textContent =
      '#ps-profile-playlist{background:rgba(20,10,32,.66);border:1px solid rgba(192,132,252,.35);border-radius:20px;padding:1rem 1.1rem;margin:1rem 0;box-shadow:0 18px 44px rgba(0,0,0,.28);}' +
      '#ps-profile-playlist .ps-profile-playlist-title{margin:.1rem 0 .3rem;font-size:1.25rem;letter-spacing:-.02em;color:#f5e6ff;}' +
      '#ps-profile-playlist .ps-profile-playlist-sub{margin:0 0 .8rem;color:#d8c8ec;font-size:.92rem;line-height:1.5;}' +
      '#ps-profile-playlist .ps-profile-playlist-now{margin:.6rem 0;color:#e9d5ff;font-weight:600;}' +
      '#ps-profile-playlist .ps-profile-playlist-note{color:#cbd5e1;}' +
      '#ps-profile-playlist .ps-profile-playlist-controls{display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0;}' +
      '#ps-profile-playlist .ps-profile-playlist-play{min-height:56px;min-width:56px;padding:.7rem 1.6rem;border-radius:999px;border:0;background:#ff5da2;color:#14060d;font:inherit;font-weight:800;cursor:pointer;}' +
      '#ps-profile-playlist .ps-profile-playlist-step{min-height:48px;padding:.5rem 1rem;border-radius:999px;border:1px solid rgba(255,93,162,.5);background:#160a24;color:#f5e6ff;font:inherit;font-weight:700;cursor:pointer;}' +
      '#ps-profile-playlist .ps-profile-playlist-audio{width:100%;margin:.4rem 0 .6rem;}' +
      '#ps-profile-playlist .ps-profile-playlist-tracks{list-style:none;margin:.4rem 0 0;padding:0;display:flex;flex-direction:column;gap:.45rem;}' +
      '#ps-profile-playlist .ps-profile-playlist-track-btn{display:flex;flex-direction:column;gap:.1rem;width:100%;min-height:48px;padding:.55rem .8rem;border-radius:12px;border:1px solid rgba(192,132,252,.25);background:rgba(10,6,20,.55);color:#f5e6ff;font:inherit;text-align:left;cursor:pointer;}' +
      '#ps-profile-playlist .ps-profile-playlist-track.is-current .ps-profile-playlist-track-btn{border-color:#ff5da2;background:rgba(255,93,162,.14);}' +
      '#ps-profile-playlist .ps-profile-playlist-track-title{font-weight:700;}' +
      '#ps-profile-playlist .ps-profile-playlist-track-sub{font-size:.85rem;color:#c4b5fd;}' +
      '#ps-profile-playlist :where(button):focus-visible{outline:3px solid #ff5da2;outline-offset:2px;}';
    (document.head || document.documentElement).appendChild(s);
  })();
  function fmtDuration(s) {
    s = Math.max(0, Math.round(Number(s) || 0));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function usernameFromPage(container) {
    var u = (container.getAttribute('data-username') || '').trim().toLowerCase();
    if (USERNAME_OK.test(u)) return u;
    var m = location.pathname.match(/^\/@([a-z0-9_]{3,24})\/?$/i);
    if (m) return m[1].toLowerCase();
    return '';
  }
  function loadCatalog() {
    return fetch(CATALOG_URL, { credentials: 'same-origin', cache: 'force-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var map = {};
        if (j && Array.isArray(j.playlists)) {
          j.playlists.forEach(function (list) {
            (list.tracks || []).forEach(function (t) {
              if (t && t.id && t.approved === true && typeof t.src === 'string' && SRC_OK.test(t.src)) {
                map[t.id] = {
                  id: t.id,
                  title: t.title || 'Untitled track',
                  artist: t.artist || 'Pleading Socially',
                  genre: t.genre || '',
                  label: t.label || (list.kind === 'ai' ? 'AI-generated' : ''),
                  durationSeconds: t.durationSeconds || 0,
                  src: t.src
                };
              }
            });
          });
        }
        return map;
      })
      .catch(function () { return {}; });
  }
  function loadSpace(username) {
    return fetch('/api/profiles/' + encodeURIComponent(username) + '/space', { credentials: 'same-origin' })
      .then(function (r) {
        if (r.status === 404) return { error: 'notfound' };
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (body) {
        if (!body || !body.ok) {
          if (body && body.locked) return { error: 'locked', locked: body.locked };
          return { error: 'notfound' };
        }
        return { space: body.space || {}, profile: body.profile || {} };
      })
      .catch(function () { return { error: 'unavailable' }; });
  }

  // Own profile (profile.html): no username in the URL, so read the
  // signed-in member's own space instead. Same shape as loadSpace.
  function loadOwnSpace() {
    return fetch('/api/me/space', { credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (body) {
        if (!body || !body.ok) return { error: 'notfound' };
        return { space: body.space || {}, profile: body.profile || {} };
      })
      .catch(function () { return { error: 'unavailable' }; });
  }

  function mount(container) {
    var username = usernameFromPage(container);
    var status = el('p', 'ps-profile-playlist-note', 'Loading playlist…');
    container.appendChild(status);
    var spaceP = username ? loadSpace(username) : loadOwnSpace();
    Promise.all([loadCatalog(), spaceP]).then(function (res) {
      var map = res[0];
      var got = res[1];
      status.textContent = '';
      if (got.error === 'notfound') {
        status.textContent = username ? 'No one here by that name.' : 'Sign in to hear your profile playlist.';
        return;
      }
      if (got.error === 'locked') {
        status.textContent = 'Sign in to hear this playlist.';
        return;
      }
      if (got.error === 'unavailable') {
        status.textContent = 'The playlist could not load right now. Try again later.';
        return;
      }
      var ids = Array.isArray(got.space.playlist) ? got.space.playlist : [];
      var tracks = [];
      var seen = {};
      ids.forEach(function (id) {
        if (typeof id === 'string' && map[id] && !seen[id]) { seen[id] = 1; tracks.push(map[id]); }
      });
      var name = (got.profile && (got.profile.displayName || got.profile.username)) || username || 'Your';
      if (!tracks.length) {
        status.textContent = name + ' has not picked a profile playlist yet.';
        return;
      }
      render(container, name, tracks, status, username);
    });
  }

  function render(container, name, tracks, status, username) {
    var index = -1;
    var audio = document.createElement('audio');
    audio.setAttribute('preload', 'metadata');
    audio.setAttribute('playsinline', '');
    audio.className = 'ps-profile-playlist-audio';
    audio.setAttribute('controls', '');

    var head = el('div', 'ps-profile-playlist-head');
    head.appendChild(el('h3', 'ps-profile-playlist-title', name + '’s playlist'));
    head.appendChild(el('p', 'ps-profile-playlist-sub', tracks.length + ' track' + (tracks.length === 1 ? '' : 's') + ' from the P.S library. Press play — nothing starts by itself.'));

    var playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'ps-profile-playlist-play';
    playBtn.textContent = 'Play playlist';
    playBtn.setAttribute('aria-label', 'Play ' + name + '’s playlist');

    var prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'ps-profile-playlist-step';
    prevBtn.textContent = 'Previous';
    var nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'ps-profile-playlist-step';
    nextBtn.textContent = 'Next';

    var controls = el('div', 'ps-profile-playlist-controls');
    controls.appendChild(prevBtn);
    controls.appendChild(playBtn);
    controls.appendChild(nextBtn);

    var nowEl = el('p', 'ps-profile-playlist-now', 'Nothing playing yet.');
    var list = el('ol', 'ps-profile-playlist-tracks');
    tracks.forEach(function (t, i) {
      var li = el('li', 'ps-profile-playlist-track');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ps-profile-playlist-track-btn';
      b.setAttribute('aria-label', 'Play ' + t.title);
      b.appendChild(el('span', 'ps-profile-playlist-track-title', t.title));
      var sub = t.artist + (t.genre ? ' · ' + t.genre : '') + (t.durationSeconds ? ' · ' + fmtDuration(t.durationSeconds) : '');
      b.appendChild(el('span', 'ps-profile-playlist-track-sub', sub));
      b.addEventListener('click', function () { playIndex(i, true); });
      li.appendChild(b);
      list.appendChild(li);
    });

    function markCurrent() {
      var rows = list.querySelectorAll('.ps-profile-playlist-track');
      for (var i = 0; i < rows.length; i++) rows[i].classList.toggle('is-current', i === index);
    }
    function setMediaSession(t) {
      if (!('mediaSession' in navigator) || !t) return;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: t.title,
          artist: t.artist || 'Pleading Socially',
          album: name + '’s playlist · Pleading Sanity'
        });
        navigator.mediaSession.setActionHandler('play', function () { audio.play(); });
        navigator.mediaSession.setActionHandler('pause', function () { audio.pause(); });
        navigator.mediaSession.setActionHandler('previoustrack', function () { step(-1); });
        navigator.mediaSession.setActionHandler('nexttrack', function () { step(1); });
      } catch (e) {}
    }
    function playIndex(i, autoplay) {
      if (i < 0 || i >= tracks.length) return;
      index = i;
      var t = tracks[i];
      if (audio.getAttribute('data-id') !== t.id) {
        audio.src = t.src;
        audio.setAttribute('data-id', t.id);
      }
      nowEl.textContent = 'Now playing: ' + t.title + ' — ' + t.artist;
      markCurrent();
      setMediaSession(t);
      if (autoplay) {
        document.dispatchEvent(new CustomEvent('ps-audio-focus', { detail: { source: 'profile-playlist' } }));
        var p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(function () { nowEl.textContent = 'Press Play to start — this browser blocked automatic playback.'; });
      }
    }
    function step(dir) {
      if (index < 0) { playIndex(dir > 0 ? 0 : tracks.length - 1, true); return; }
      var ni = index + dir;
      if (ni < 0) ni = tracks.length - 1;
      if (ni >= tracks.length) ni = 0;
      playIndex(ni, true);
    }
    playBtn.addEventListener('click', function () {
      if (index < 0) { playIndex(0, true); return; }
      if (audio.paused) {
        document.dispatchEvent(new CustomEvent('ps-audio-focus', { detail: { source: 'profile-playlist' } }));
        audio.play().catch(function () {});
      } else audio.pause();
    });
    prevBtn.addEventListener('click', function () { step(-1); });
    nextBtn.addEventListener('click', function () { step(1); });
    audio.addEventListener('play', function () { playBtn.textContent = 'Pause'; });
    audio.addEventListener('pause', function () { playBtn.textContent = index < 0 ? 'Play playlist' : 'Play'; });
    audio.addEventListener('ended', function () {
      if (index >= 0 && index < tracks.length - 1) playIndex(index + 1, true);
      else { playBtn.textContent = 'Play again'; nowEl.textContent = 'Playlist finished.'; }
    });
    audio.addEventListener('error', function () {
      nowEl.textContent = 'That track did not load. Try the next one.';
    });
    document.addEventListener('ps-audio-stop', function () { audio.pause(); });
    document.addEventListener('ps-audio-focus', function (e) {
      if (e && e.detail && e.detail.source !== 'profile-playlist') audio.pause();
    });

    // Load the first track ready to play (no sound until a tap).
    playIndex(0, false);
    playBtn.textContent = 'Play playlist';
    nowEl.textContent = 'Ready — press Play. Nothing starts by itself.';
    // Like / Share / Save — this is a public playlist on a member's
    // own page, so anyone can like it, share its working link, or
    // (signed-in members) save a copy into their own mixes. Guests
    // are sent to sign in to save. Likes stay on this device only.
    var shareRow = el('div', 'ps-profile-playlist-controls');
    if (window.PSReactions && window.PSReactions.reactionButtons) {
      shareRow.appendChild(window.PSReactions.reactionButtons('playlist', 'profile:' + (username || 'me'), name + '’s playlist'));
    }
    var pageUrl = username
      ? 'https://pleadingsanity.co.uk/@' + encodeURIComponent(username)
      : 'https://pleadingsanity.co.uk/profile.html';
    var shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className = 'ps-profile-playlist-step';
    shareBtn.textContent = 'Share playlist';
    shareBtn.setAttribute('aria-label', 'Share ' + name + '’s playlist');
    shareBtn.addEventListener('click', function () {
      var text = name + '’s playlist · Pleading Sanity';
      var done = function (msg) { var old = shareBtn.textContent; shareBtn.textContent = msg; setTimeout(function () { shareBtn.textContent = old; }, 1800); };
      if (navigator.share) {
        navigator.share({ title: 'Pleading Sanity Music', text: text, url: pageUrl })
          .then(function () { done('Shared'); })
          .catch(function () { if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + pageUrl).then(function () { done('Link copied'); }, function () { done('Share'); }); });
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(text + ' ' + pageUrl).then(function () { done('Link copied'); }, function () { done('Share'); });
      }
    });
    shareRow.appendChild(shareBtn);
    var hasSession = false;
    try { hasSession = !!localStorage.getItem('gotrue.user'); } catch (e) {}
    if (hasSession) {
      var saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'ps-profile-playlist-step';
      saveBtn.textContent = 'Save a copy';
      saveBtn.setAttribute('aria-label', 'Save a copy of ' + name + '’s playlist to your own mixes');
      saveBtn.addEventListener('click', function () {
        function doSave() {
          if (!window.PSUserPlaylists || !window.PSUserPlaylists.savePlaylist) { saveBtn.textContent = 'Could not save just now'; return; }
          var ids = tracks.map(function (t) { return t.id; });
          var saved = window.PSUserPlaylists.savePlaylist(name + '’s playlist', ids);
          saveBtn.textContent = saved ? 'Saved to your mixes' : 'Playlist cap reached';
          setTimeout(function () { saveBtn.textContent = 'Save a copy'; }, 2500);
        }
        if (window.PSUserPlaylists) { doSave(); return; }
        var s = document.createElement('script');
        s.src = '/js/ps-user-playlists.js';
        s.onload = doSave;
        s.onerror = function () { saveBtn.textContent = 'Could not save just now'; };
        document.head.appendChild(s);
      });
      shareRow.appendChild(saveBtn);
    } else {
      var signin = document.createElement('a');
      signin.className = 'ps-profile-playlist-step';
      signin.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
      signin.textContent = 'Sign in to save a copy';
      shareRow.appendChild(signin);
    }
    container.appendChild(head);
    container.appendChild(nowEl);
    container.appendChild(controls);
    container.appendChild(audio);
    container.appendChild(list);
    container.appendChild(shareRow);
    if (status && status.parentNode === container) container.removeChild(status);
  }

  function boot() {
    var container = document.getElementById('ps-profile-playlist');
    if (!container) return;
    mount(container);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
