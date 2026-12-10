/* ============================================================
   PLEADING SANITY — REACTIONS (ps-reactions.js)
   Like AND dislike, positive and negative, on the things that
   matter: music tracks, games, profiles, and (via social.js)
   community feed posts.

   HONEST LIMITS — read before you change this file:
   - Front-end ONLY. Reactions are stored on this device in
     localStorage (`ps-reactions-v1`). There is NO backend for
     track / game / profile reactions, so nothing is sent anywhere
     and nothing is shared with anyone else. The feed Heart is
     different: it is backend-backed (POST /api/posts/:id/like)
     and already exists in js/social.js — this file does not touch it.
   - PRIVATE by design. Only your own reaction is ever shown.
     There are NO public counts and nothing is ranked, so a
     dislike can never be used to shame a person or a track.
     A dislike means "not for me" and only you see it. This keeps
     the sanctuary kind while still giving everyone a negative like.
   - The feed deliberately has "no downvotes, ever" on the backend
     (see netlify/functions/posts.mts). The dislike added here for
     feed posts is local-only, on this device, for the same reason:
     it is a private signal, never a public number, never sent.
   - Music rights are unverified. Reactions do NOT re-seed or
     publish any playlist. The public "Best of Sanity's" playlist
     stays de-seeded. A "like" on a track only affects your own
     "Loved by you" list on this device.

   Usage:
   - Any element with [data-ps-react] gets Like + Dislike buttons.
     data-ps-react-kind="track|game|profile|post" and
     data-ps-react-id="the stable id" (track id, game slug, username,
     post id). data-ps-react-label="readable name" for aria labels.
   - Game cards (.game-card[data-game]) are enhanced automatically.
   - PSReactions.reactionButtons(kind, id, label) builds the buttons
     for code that renders its own cards (js/ps-playlists.js).
   - Any [data-ps-loved="track|game"] container is filled with the
     things YOU liked of that kind, on this device only.
   - Fires a CustomEvent "ps-reaction" {kind, id, value} on change.
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'ps-reactions-v1';

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      var d = raw ? JSON.parse(raw) : {};
      return d && typeof d === 'object' ? d : {};
    } catch (e) { return {}; }
  }

  function write(map) {
    try { localStorage.setItem(KEY, JSON.stringify(map)); } catch (e) { /* private mode — reactions just do not persist */ }
  }

  function itemKey(kind, id) { return String(kind) + ':' + String(id); }

  function get(kind, id) {
    var v = read()[itemKey(kind, id)];
    return v === 'like' || v === 'dislike' ? v : null;
  }

  function set(kind, id, value) {
    var map = read();
    var k = itemKey(kind, id);
    if (value === 'like' || value === 'dislike') map[k] = value;
    else delete map[k];
    write(map);
    try {
      document.dispatchEvent(new CustomEvent('ps-reaction', {
        detail: { kind: kind, id: id, value: value || null }
      }));
    } catch (e) {}
    renderLoved();
  }

  /* Toggle: tapping the same reaction again clears it; tapping the
     other one switches to it. */
  function toggle(kind, id, value) {
    set(kind, id, get(kind, id) === value ? null : value);
  }

  function lovedIds(kind) {
    var map = read();
    var out = [];
    var prefix = String(kind) + ':';
    for (var k in map) {
      if (Object.prototype.hasOwnProperty.call(map, k) && k.indexOf(prefix) === 0 && map[k] === 'like') {
        out.push(k.slice(prefix.length));
      }
    }
    return out;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  /* One pair of round Like / Dislike buttons for an item. */
  function reactionButtons(kind, id, label) {
    var wrap = el('span', 'ps-reactions');
    wrap.setAttribute('data-ps-reaction-wrap', '');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Like or dislike ' + (label || id));
    var current = get(kind, id);

    var like = document.createElement('button');
    like.type = 'button';
    like.className = 'ps-react ps-react-like' + (current === 'like' ? ' is-on' : '');
    like.setAttribute('aria-pressed', current === 'like' ? 'true' : 'false');
    like.setAttribute('aria-label', 'Like ' + (label || id) + ' — only you see this');
    like.setAttribute('title', 'Like — only you see this, it stays on this device');
    like.innerHTML = '<span aria-hidden="true">👍</span> <span>Like</span>';
    like.addEventListener('click', function () {
      toggle(kind, id, 'like');
      syncButtons(wrap, kind, id, label);
    });

    var dislike = document.createElement('button');
    dislike.type = 'button';
    dislike.className = 'ps-react ps-react-dislike' + (current === 'dislike' ? ' is-on' : '');
    dislike.setAttribute('aria-pressed', current === 'dislike' ? 'true' : 'false');
    dislike.setAttribute('aria-label', 'Dislike ' + (label || id) + ' — not for me, only you see this');
    dislike.setAttribute('title', 'Not for me — only you see this, it stays on this device');
    dislike.innerHTML = '<span aria-hidden="true">👎</span> <span>Not for me</span>';
    dislike.addEventListener('click', function () {
      toggle(kind, id, 'dislike');
      syncButtons(wrap, kind, id, label);
    });

    wrap.appendChild(like);
    wrap.appendChild(dislike);
    return wrap;
  }

  function syncButtons(wrap, kind, id, label) {
    var current = get(kind, id);
    var like = wrap.querySelector('.ps-react-like');
    var dislike = wrap.querySelector('.ps-react-dislike');
    if (like) {
      like.classList.toggle('is-on', current === 'like');
      like.setAttribute('aria-pressed', current === 'like' ? 'true' : 'false');
    }
    if (dislike) {
      dislike.classList.toggle('is-on', current === 'dislike');
      dislike.setAttribute('aria-pressed', current === 'dislike' ? 'true' : 'false');
    }
  }

  /* Fill every [data-ps-react] container with buttons. */
  function enhanceDeclared(root) {
    var nodes = (root || document).querySelectorAll('[data-ps-react]');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.getAttribute('data-ps-react-done')) continue;
      n.setAttribute('data-ps-react-done', '1');
      var kind = n.getAttribute('data-ps-react-kind') || 'item';
      var id = n.getAttribute('data-ps-react-id') || n.getAttribute('data-ps-react');
      /* A profile reaction with no id takes the username from the URL
         (/@username, the same source js/page-member.js uses, or ?user=). */
      if (!id && kind === 'profile') {
        try {
          var path = location.pathname;
          if (path.slice(0, 2) === '/@') path = path.slice(2);
          if (path.charAt(path.length - 1) === '/') path = path.slice(0, -1);
          id = decodeURIComponent(path).toLowerCase()
            || (new URLSearchParams(location.search).get('user') || '').toLowerCase();
        } catch (e) { id = ''; }
      }
      var label = n.getAttribute('data-ps-react-label') || id;
      if (!id) continue;
      n.appendChild(reactionButtons(kind, id, label));
      var note = el('p', 'ps-reactions-note', 'Only you see this — it stays on this device.');
      n.appendChild(note);
    }
  }

  /* Game cards: append a reaction row to each .game-card[data-game]. */
  function enhanceGames(root) {
    var cards = (root || document).querySelectorAll('.game-card[data-game]');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.getAttribute('data-ps-react-done')) continue;
      card.setAttribute('data-ps-react-done', '1');
      var slug = card.getAttribute('data-game');
      var title = card.querySelector('h3');
      var label = title ? title.textContent.trim() : slug;
      var content = card.querySelector('.game-content') || card;
      var row = el('div', 'ps-reactions-row');
      row.appendChild(reactionButtons('game', slug, label));
      content.appendChild(row);
    }
  }

  /* "Loved by you" — lists only YOUR likes of a kind, on this device.
     Titles are read from the page where the item is rendered
     ([data-track-id] / .game-card h3); an id is shown if no title is found. */
  function titleFor(kind, id) {
    var node = null;
    if (kind === 'track') node = document.querySelector('[data-track-id="' + id + '"]');
    if (kind === 'game') node = document.querySelector('.game-card[data-game="' + id + '"] h3');
    if (node) {
      if (kind === 'track') {
        var card = node.closest('.ps-track-card');
        var t = card && card.querySelector('.ps-track-title');
        if (t) return t.textContent.trim();
        return node.getAttribute('aria-label') || id;
      }
      return node.textContent.trim();
    }
    return id;
  }

  function renderLoved() {
    var containers = document.querySelectorAll('[data-ps-loved]');
    for (var i = 0; i < containers.length; i++) {
      var box = containers[i];
      var kind = box.getAttribute('data-ps-loved');
      var ids = lovedIds(kind);
      box.textContent = '';
      if (!ids.length) {
        box.appendChild(el('p', 'ps-loved-empty',
          kind === 'track'
            ? 'Nothing loved yet — tap Like on a track and it will show up here, only on this device.'
            : 'Nothing loved yet — tap Like on a game and it will show up here, only on this device.'));
        continue;
      }
      var list = el('ul', 'ps-loved-list');
      ids.forEach(function (id) {
        var li = el('li', 'ps-loved-item', titleFor(kind, id));
        list.appendChild(li);
      });
      box.appendChild(list);
      box.appendChild(el('p', 'ps-reactions-note', 'Only on this device — your likes are never shared or counted publicly.'));
    }
  }

  function enhanceAll(root) {
    try { enhanceDeclared(root); } catch (e) {}
    try { enhanceGames(root); } catch (e) {}
    try { renderLoved(); } catch (e) {}
  }

  /* Track and game lists render after this script loads, so watch for
     new cards and enhance them as they appear. */
  function init() {
    enhanceAll(document);
    if (typeof MutationObserver === 'undefined') return;
    var pending = false;
    var obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; enhanceAll(document); }, 250);
    });
    try { obs.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    document.addEventListener('ps-reaction', function () { renderLoved(); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.PSReactions = {
    get: get,
    set: set,
    toggle: toggle,
    lovedIds: lovedIds,
    reactionButtons: reactionButtons,
    enhanceAll: enhanceAll,
    renderLoved: renderLoved
  };
})();
