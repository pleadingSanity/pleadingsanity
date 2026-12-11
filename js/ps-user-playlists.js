/* My Playlists — make your own mixes from the P.S library.
   Stored on this device under localStorage key ps-user-playlists-v1.
   No playlist is created for you: music rights for the P.S AI tracks
   are still unverified, so nothing here auto-seeds a public playlist.
   You make your own mixes and add exactly the tracks you choose.
   Playing a playlist uses the P.S Radio queue (play first, enqueue
   the rest in order) so it follows the same plain <audio> path as
   everything else on this page — no Web Audio, no autoplay.
   When signed in, the playlist marked "profile playlist" is also
   saved to the member's account with PUT /api/me/space
   { space: { ..., playlist: [track ids] } } — the full space object
   is always sent back, never just the playlist, so theme, cover,
   song, top8 and links are never clobbered. If sign-in or the API
   is unavailable, everything still works on this device only.
   Shane's Voice tracks and AI tracks are never mixed by us — a
   playlist holds exactly the tracks its owner puts in it.
   Other music on the site (liked songs, Sanity's Songs, radio) can
   be saved here too: those tracks are YouTube links, not P.S audio,
   so they are stored with their title/artist/link (pl.meta, and the
   page-level window.PSExternalTracks registry) and open on YouTube
   instead of playing in the P.S player. They never enter the
   P.S AI Playlist — that list is data/ps-playlists.json only. */
(function () {
  'use strict';
  var KEY = 'ps-user-playlists-v1';
  var MAX_TRACKS = 50;
  var MAX_PLAYLISTS = 20;
  var MAX_NAME = 60;
  var SYNC_DEBOUNCE_MS = 800;

  var doc = null;
  var wired = false; // document-level listeners: bind once, never again
  var active = null; // { playlistId, order:[ids], repeatAll }
  var lastTrackId = '';
  var lastTime = 0;
  var lastDuration = 0;
  var syncTimer = null;
  var pickerEl = null;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function radio() { return window.PSRadio || null; }
  function readStore() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || '');
      return v && typeof v === 'object' ? v : null;
    } catch (e) { return null; }
  }
  function writeStore() {
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; } catch (e) { return false; }
  }
  function newId() {
    return 'pl-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1296).toString(36);
  }
  function cleanIds(ids) {
    var out = [];
    var seen = {};
    (ids || []).forEach(function (id) {
      if (typeof id === 'string' && id && !seen[id]) { seen[id] = 1; out.push(id); }
    });
    return out.slice(0, MAX_TRACKS);
  }
  function load() {
    var saved = readStore();
    if (saved && Array.isArray(saved.playlists)) {
      doc = saved;
      doc.playlists.forEach(function (p) {
        p.trackIds = cleanIds(p.trackIds);
        if (typeof p.repeat !== 'boolean') p.repeat = false;
        if (!p.meta || typeof p.meta !== 'object') p.meta = {};
      });
      if (!doc.profilePlaylistId && doc.playlists.length) doc.profilePlaylistId = doc.playlists[0].id;
      return;
    }
    // No auto-seed: the listener starts with no playlists and makes their
    // own. (Music rights for the P.S AI tracks are unverified — this file
    // must never auto-create a public playlist holding them.)
    doc = { version: 1, seeded: false, profilePlaylistId: '', playlists: [] };
    writeStore();
  }
  function save() { writeStore(); }
  function findPlaylist(id) {
    for (var i = 0; i < doc.playlists.length; i++) if (doc.playlists[i].id === id) return doc.playlists[i];
    return null;
  }
  function catalogMap() {
    var map = {};
    var r = radio();
    var cat = r ? r.catalog() : [];
    cat.forEach(function (t) { if (t && t.id) map[t.id] = t; });
    return map;
  }
  // Tracks that are not P.S audio (liked songs, Sanity's Songs,
  // radio): pages register them here as { title, artist, youtube }
  // under their save id, and playlists keep a copy in pl.meta so the
  // title survives a reload. The P.S catalog map always wins.
  function externalMeta(id) {
    try {
      var reg = window.PSExternalTracks || {};
      if (reg[id]) return reg[id];
    } catch (e) {}
    return null;
  }
  function trackLabel(map, id, pl) {
    var t = map[id];
    if (t) return t;
    var meta = (pl && pl.meta && pl.meta[id]) || externalMeta(id) || null;
    if (meta) return { id: id, title: meta.title || id, artist: meta.artist || '', genre: meta.genre || '', kind: 'youtube', youtube: meta.youtube || '' };
    return { id: id, title: id, artist: '', genre: '', kind: '' };
  }
  function isExternal(t) { return !!t && (t.kind === 'youtube' || (typeof t.youtube === 'string' && !!t.youtube)); }

  // ---------- playback: play a whole playlist through the radio queue ----------
  function shuffled(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }
  function startPlaylist(pl, opts) {
    var r = radio();
    if (!r || !r.ready || !r.ready()) { setNote('The playlist is still loading. Try again in a moment.'); return; }
    var map = catalogMap();
    var all = cleanIds(pl.trackIds);
    var ids = all.filter(function (id) { return !!map[id]; });
    var skipped = all.length - ids.length;
    if (!ids.length) {
      setNote(skipped
        ? '“' + pl.name + '” holds YouTube tracks only — open them from the list below, they play on YouTube.'
        : '“' + pl.name + '” has no playable tracks right now.');
      return;
    }
    var order = opts && opts.shuffle ? shuffled(ids) : ids.slice();
    if (r.setRadio) r.setRadio(false); // queue is only consumed with radio off
    if (r.clearQueue) r.clearQueue();
    active = { playlistId: pl.id, order: order, repeatAll: !!pl.repeat };
    lastTrackId = '';
    lastTime = 0;
    lastDuration = 0;
    r.play(order[0]);
    for (var i = 1; i < order.length; i++) if (r.enqueue) r.enqueue(order[i]);
    setNote('Playing “' + pl.name + '”' + (opts && opts.shuffle ? ' (shuffled)' : '') + ' — ' + order.length + ' track' + (order.length === 1 ? '' : 's') + '.' + (skipped ? ' ' + skipped + ' YouTube track' + (skipped === 1 ? '' : 's') + ' in this list open on YouTube instead.' : ''));
  }
  function stopActive() { active = null; }

  // ---------- profile playlist sync (signed-in members only) ----------
  function hasSession() {
    try { return !!localStorage.getItem('gotrue.user'); } catch (e) { return false; }
  }
  var authP = null;
  function authApi() {
    if (!authP) authP = import('/js/auth.js').catch(function () { return null; });
    return authP;
  }
  function profilePlaylist() {
    return findPlaylist(doc.profilePlaylistId) || doc.playlists[0] || null;
  }
  function setNote(msg) {
    var n = $('ps-pl-sync-note');
    if (n) n.textContent = msg || '';
  }
  function syncProfile() {
    var pl = profilePlaylist();
    if (!pl) return;
    if (!hasSession()) {
      setNote('Saved on this device. Sign in to show “' + pl.name + '” on your profile.');
      return;
    }
    authApi().then(function (m) {
      if (!m || typeof m.api !== 'function') { setNote('Saved on this device only — sign-in is not available right now.'); return; }
      return m.api('/api/me/space').then(function (body) {
        if (!body || !body.ok || !body.space) throw new Error('space unavailable');
        var space = body.space;
        space.playlist = cleanIds(pl.trackIds);
        return m.api('/api/me/space', { method: 'PUT', body: { space: space } });
      }).then(function () {
        setNote('“' + pl.name + '” is your profile playlist — saved to your account.');
      }, function (err) {
        if (err && err.status === 401) setNote('Saved on this device. Sign in again to show “' + pl.name + '” on your profile.');
        else setNote('Saved on this device only — your account could not be reached just now.');
      });
    }).catch(function () { setNote('Saved on this device only — your account could not be reached just now.'); });
  }
  function scheduleSync() {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(syncProfile, SYNC_DEBOUNCE_MS);
  }

  // ---------- render ----------
  function render() {
    var list = $('ps-pl-list');
    if (!list) return;
    var map = catalogMap();
    list.textContent = '';
    if (!doc.playlists.length) {
      list.appendChild(el('p', 'ps-pl-soon', 'No playlists yet. Make your first one above, then use “Add to playlist” on any track you love to fill it.'));
      return;
    }
    doc.playlists.forEach(function (pl) {
      var card = el('article', 'ps-user-pl');
      card.setAttribute('data-playlist-id', pl.id);
      var head = el('div', 'ps-user-pl-head');
      head.appendChild(el('h3', 'ps-user-pl-name', pl.name));
      var count = pl.trackIds.length;
      head.appendChild(el('span', 'ps-user-pl-count', count + ' track' + (count === 1 ? '' : 's')));
      if (pl.id === doc.profilePlaylistId) head.appendChild(el('span', 'ps-user-pl-profile', 'Profile playlist'));
      card.appendChild(head);
      var actions = el('div', 'ps-user-pl-actions');
      if (window.PSReactions && window.PSReactions.reactionButtons) {
        actions.appendChild(window.PSReactions.reactionButtons('playlist', 'userpl:' + pl.id, pl.name));
      }
      function btn(cls, label, aria, fn) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        b.textContent = label;
        if (aria) b.setAttribute('aria-label', aria);
        b.addEventListener('click', fn);
        actions.appendChild(b);
        return b;
      }
      btn('ps-user-pl-play', 'Play', 'Play ' + pl.name + ' in order', function () { startPlaylist(pl, { shuffle: false }); });
      btn('ps-user-pl-shuffle', 'Shuffle', 'Play ' + pl.name + ' shuffled', function () { startPlaylist(pl, { shuffle: true }); });
      var rep = btn('ps-user-pl-repeat', pl.repeat ? 'Repeat on' : 'Repeat', 'Repeat ' + pl.name + ' when it ends', function () {
        pl.repeat = !pl.repeat;
        if (active && active.playlistId === pl.id) active.repeatAll = pl.repeat;
        save(); render();
      });
      rep.setAttribute('aria-pressed', pl.repeat ? 'true' : 'false');
      if (pl.id !== doc.profilePlaylistId) {
        btn('ps-user-pl-makepf', 'Set as profile playlist', 'Show ' + pl.name + ' on your profile', function () {
          doc.profilePlaylistId = pl.id;
          save(); render(); scheduleSync();
        });
      }
      btn('ps-user-pl-rename', 'Rename', 'Rename ' + pl.name, function () { startRename(card, pl); });
      var del = btn('ps-user-pl-delete', 'Delete', 'Delete ' + pl.name, function () {
        if (del.getAttribute('data-armed') === '1') {
          doc.playlists = doc.playlists.filter(function (p) { return p.id !== pl.id; });
          if (doc.profilePlaylistId === pl.id) doc.profilePlaylistId = doc.playlists.length ? doc.playlists[0].id : '';
          if (active && active.playlistId === pl.id) active = null;
          save(); render(); scheduleSync();
        } else {
          del.setAttribute('data-armed', '1');
          del.textContent = 'Sure? Tap again to delete';
          setTimeout(function () { if (del.isConnected) { del.removeAttribute('data-armed'); del.textContent = 'Delete'; } }, 4000);
        }
      });
      card.appendChild(actions);
      if (!pl.trackIds.length) {
        card.appendChild(el('p', 'ps-pl-soon', 'No tracks yet. Use “Add to playlist” on any track below.'));
      } else {
        var ol = el('ol', 'ps-user-pl-tracks');
        pl.trackIds.forEach(function (id, idx) {
          var t = trackLabel(map, id, pl);
          var li = el('li', 'ps-user-pl-track');
          var playBtn = document.createElement('button');
          playBtn.type = 'button';
          playBtn.className = 'ps-user-pl-track-play';
          playBtn.setAttribute('data-track-id', id);
          playBtn.setAttribute('aria-label', 'Play ' + (t.title || id));
          var meta = el('span', 'ps-user-pl-track-meta');
          meta.appendChild(el('span', 'ps-user-pl-track-title', t.title || id));
          var sub = (t.artist || 'Pleading Socially') + (t.genre ? ' · ' + t.genre : '');
          meta.appendChild(el('span', 'ps-user-pl-track-sub', sub));
          if (isExternal(t)) {
            // YouTube track: no in-page audio — link out honestly.
            var yt = document.createElement('a');
            yt.href = t.youtube;
            yt.target = '_blank';
            yt.rel = 'noopener noreferrer';
            yt.className = 'ps-user-pl-track-yt';
            yt.textContent = 'Open on YouTube ↗';
            yt.setAttribute('aria-label', 'Open ' + (t.title || id) + ' on YouTube');
            meta.appendChild(yt);
            playBtn.appendChild(meta);
            playBtn.addEventListener('click', function () { window.open(t.youtube, '_blank', 'noopener'); });
          } else {
            playBtn.appendChild(meta);
            playBtn.addEventListener('click', function () {
              active = null;
              var r = radio();
              if (r && r.ready && r.ready()) r.play(id);
            });
          }
          li.appendChild(playBtn);
          var rowBtns = el('span', 'ps-user-pl-track-btns');
          function small(cls, label, aria, fn, disabled) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = cls;
            b.textContent = label;
            b.setAttribute('aria-label', aria);
            if (disabled) b.disabled = true;
            b.addEventListener('click', fn);
            rowBtns.appendChild(b);
          }
          small('ps-user-pl-up', '↑', 'Move ' + (t.title || id) + ' up', function () {
            if (idx === 0) return;
            var tmp = pl.trackIds[idx - 1]; pl.trackIds[idx - 1] = pl.trackIds[idx]; pl.trackIds[idx] = tmp;
            save(); render(); scheduleSync();
          }, idx === 0);
          small('ps-user-pl-down', '↓', 'Move ' + (t.title || id) + ' down', function () {
            if (idx >= pl.trackIds.length - 1) return;
            var tmp = pl.trackIds[idx + 1]; pl.trackIds[idx + 1] = pl.trackIds[idx]; pl.trackIds[idx] = tmp;
            save(); render(); scheduleSync();
          }, idx >= pl.trackIds.length - 1);
          small('ps-user-pl-remove', 'Remove', 'Remove ' + (t.title || id) + ' from ' + pl.name, function () {
            pl.trackIds.splice(idx, 1);
            save(); render(); scheduleSync();
          });
          li.appendChild(rowBtns);
          ol.appendChild(li);
        });
        card.appendChild(ol);
      }
      list.appendChild(card);
    });
  }
  function startRename(card, pl) {
    var nameEl = card.querySelector('.ps-user-pl-name');
    if (!nameEl || card.querySelector('.ps-user-pl-rename-input')) return;
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'ps-user-pl-rename-input';
    input.value = pl.name;
    input.maxLength = MAX_NAME;
    input.setAttribute('aria-label', 'New name for this playlist');
    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'ps-user-pl-rename-save';
    saveBtn.textContent = 'Save name';
    function commit() {
      var v = input.value.trim().slice(0, MAX_NAME);
      if (v) { pl.name = v; save(); scheduleSync(); }
      render();
    }
    saveBtn.addEventListener('click', commit);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      if (e.key === 'Escape') render();
    });
    nameEl.replaceWith(input);
    input.focus();
    input.select();
    var head = card.querySelector('.ps-user-pl-head');
    if (head) head.appendChild(saveBtn);
  }

  // ---------- add-to-playlist picker ----------
  function closePicker() {
    if (pickerEl && pickerEl.parentNode) pickerEl.parentNode.removeChild(pickerEl);
    pickerEl = null;
    document.removeEventListener('click', onDocClick, true);
    document.removeEventListener('keydown', onPickerKey, true);
  }
  function onDocClick(e) {
    if (pickerEl && !pickerEl.contains(e.target)) closePicker();
  }
  function onPickerKey(e) { if (e.key === 'Escape') closePicker(); }
  function openPicker(trackId, anchor) {
    closePicker();
    var map = catalogMap();
    var t = trackLabel(map, trackId);
    var ext = externalMeta(trackId);
    var menu = el('div', 'ps-pl-picker');
    menu.setAttribute('role', 'menu');
    menu.appendChild(el('p', 'ps-pl-picker-title', 'Add “' + (t.title || trackId) + '” to…'));
    doc.playlists.forEach(function (pl) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ps-pl-picker-item';
      b.setAttribute('role', 'menuitem');
      b.textContent = pl.name + (pl.trackIds.indexOf(trackId) !== -1 ? ' ✓' : '');
      b.addEventListener('click', function () {
        if (pl.trackIds.indexOf(trackId) === -1) {
          pl.trackIds.push(trackId);
          if (ext) {
            if (!pl.meta || typeof pl.meta !== 'object') pl.meta = {};
            pl.meta[trackId] = { title: ext.title || '', artist: ext.artist || '', youtube: ext.youtube || '', genre: ext.genre || '' };
          }
          save(); render(); scheduleSync();
          flashAdded(anchor, 'Added to ' + pl.name);
        } else {
          flashAdded(anchor, 'Already in ' + pl.name);
        }
        closePicker();
      });
      menu.appendChild(b);
    });
    var nb = document.createElement('button');
    nb.type = 'button';
    nb.className = 'ps-pl-picker-item ps-pl-picker-new';
    nb.setAttribute('role', 'menuitem');
    nb.textContent = 'New playlist…';
    nb.addEventListener('click', function () {
      if (doc.playlists.length >= MAX_PLAYLISTS) { setNote('You have ' + MAX_PLAYLISTS + ' playlists already — delete one to make a new one.'); closePicker(); return; }
      var pl = { id: newId(), name: 'Playlist ' + (doc.playlists.length + 1), createdAt: Date.now(), repeat: false, trackIds: [trackId], meta: {} };
      if (ext) pl.meta[trackId] = { title: ext.title || '', artist: ext.artist || '', youtube: ext.youtube || '', genre: ext.genre || '' };
      doc.playlists.push(pl);
      save(); render(); scheduleSync();
      flashAdded(anchor, 'Added to ' + pl.name);
      closePicker();
    });
    menu.appendChild(nb);
    document.body.appendChild(menu);
    pickerEl = menu;
    var r = anchor.getBoundingClientRect();
    var mw = menu.offsetWidth || 240;
    var mh = menu.offsetHeight || 200;
    var left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.left));
    var top = r.bottom + 6;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    document.addEventListener('click', onDocClick, true);
    document.addEventListener('keydown', onPickerKey, true);
  }
  function flashAdded(anchor, msg) {
    if (!anchor) return;
    var old = anchor.textContent;
    anchor.textContent = msg;
    setTimeout(function () { if (anchor.isConnected) anchor.textContent = old; }, 1800);
  }

  // ---------- create form ----------
  function bindCreate() {
    var form = $('ps-pl-create-form');
    if (!form || form._psBound) return;
    form._psBound = true;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('ps-pl-new-name');
      var name = (input ? input.value : '').trim().slice(0, MAX_NAME);
      if (!name) name = 'Playlist ' + (doc.playlists.length + 1);
      if (doc.playlists.length >= MAX_PLAYLISTS) { setNote('You have ' + MAX_PLAYLISTS + ' playlists already — delete one to make a new one.'); return; }
      doc.playlists.push({ id: newId(), name: name, createdAt: Date.now(), repeat: false, trackIds: [] });
      save(); render();
      if (input) input.value = '';
      setNote('“' + name + '” is ready — use “Add to playlist” on any track to fill it.');
    });
  }

  // ---------- watch the radio so a finished playlist can repeat ----------
  // The radio plays a playlist by queueing its tracks in order. This
  // watcher follows the sequence: each new track must be the next one
  // in the playlist order. When the sequence breaks, the playlist is
  // over — if the last track ended naturally and repeat is on, the
  // playlist starts again; otherwise it lets go and the radio carries
  // on as normal. A manual jump (tap a track, Prev, Next mid-track)
  // breaks the sequence on purpose and never triggers a restart.
  function watchRadio() {
    document.addEventListener('ps-radio', function (e) {
      var detail = e.detail || {};
      var t = detail.track;
      var endedNaturally = lastDuration > 0 && lastTime >= lastDuration - 2;
      if (t) { lastTime = detail.time || 0; lastDuration = detail.duration || 0; }
      if (!active || !t) return;
      var idx = active.order.indexOf(t.id);
      var lastIdx = active.order.indexOf(lastTrackId);
      if (lastTrackId === '') {
        // First event after starting: must be the first track.
        if (idx !== 0) { active = null; }
      } else if (idx === lastIdx) {
        // Same track re-emitted (time updates) — still on sequence.
      } else if (idx === lastIdx + 1) {
        // Advanced to the next playlist track, as queued.
      } else {
        // Sequence broke: playlist over, or the listener took over.
        if (lastIdx === active.order.length - 1 && endedNaturally && active.repeatAll) {
          var pl = findPlaylist(active.playlistId);
          if (pl) { startPlaylist(pl, { shuffle: false }); return; }
        }
        active = null;
      }
      lastTrackId = t.id;
    });
    document.addEventListener('ps-audio-stop', stopActive);
    // A tap on any track Play button outside this section is the listener
    // taking over — the playlist stops owning what plays next.
    document.addEventListener('click', function (e) {
      if (!active) return;
      var elx = e.target && e.target.closest ? e.target.closest('[data-track-id]') : null;
      if (elx && !elx.closest('#ps-my-playlists')) active = null;
    }, true);
  }

  function bindAddButtons() {
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-ps-add-playlist]') : null;
      if (!btn) return;
      e.preventDefault();
      openPicker(btn.getAttribute('data-ps-add-playlist'), btn);
    });
  }

  function whenReady(fn) {
    var done = false;
    function run() { if (done) return; done = true; fn(); }
    if (radio() && radio().ready()) { run(); return; }
    document.addEventListener('ps-radio-ready', run, { once: true });
    setTimeout(function () { if (radio() && radio().ready()) run(); }, 2000);
    setTimeout(run, 4000); // never leave the section blank
  }

  function mount() {
    load();
    if (!wired) {
      wired = true;
      watchRadio();
      bindAddButtons();
    }
    if (!$('ps-my-playlists')) return;
    bindCreate();
    whenReady(function () {
      render();
      if (hasSession()) scheduleSync();
    });
  }

  document.addEventListener('ps:navigate', function () {
    active = null;
    mount();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  // Small read-only handle for other page scripts and debugging.
  window.PSUserPlaylists = {
    list: function () { load(); return doc.playlists.map(function (p) { return { id: p.id, name: p.name, trackIds: p.trackIds.slice() }; }); },
    profilePlaylist: function () { load(); var p = profilePlaylist(); return p ? { id: p.id, name: p.name, trackIds: p.trackIds.slice() } : null; },
    // Save someone else's playlist into your own mixes. Members only
    // in the caller (guests are sent to sign in first). Returns the
    // new playlist's name, or '' when the 20-playlist cap is hit.
    savePlaylist: function (name, trackIds, meta) {
      load();
      if (doc.playlists.length >= MAX_PLAYLISTS) return '';
      var clean = cleanIds(trackIds || []);
      if (!clean.length) return '';
      var pl = { id: newId(), name: (name || 'Saved playlist').slice(0, MAX_NAME), createdAt: Date.now(), repeat: false, trackIds: clean, meta: {} };
      (clean).forEach(function (id) {
        var m = (meta && meta[id]) || externalMeta(id);
        if (m) pl.meta[id] = { title: m.title || '', artist: m.artist || '', youtube: m.youtube || '', genre: m.genre || '' };
      });
      doc.playlists.push(pl);
      save();
      if (hasSession()) scheduleSync();
      return pl.name;
    }
  };
})();
