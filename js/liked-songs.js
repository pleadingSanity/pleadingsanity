/* Pleading Sanity — Liked Songs, 28 Nov 2026.
   Renders /data/liked-songs.json into #liked-songs-list as track rows,
   with genre chips (#liked-songs-genres) to filter the list.
   Other artists' songs are never copied here: verified rows link out to
   the official YouTube player; the rest link to a YouTube search for the
   song, because no video was verified for them. Hearts are the visitor's
   own, stored only on this device (localStorage ps-liked-hearts). Nothing
   is sent anywhere. No counts, durations or play figures are shown that
   the source data does not have — chip counts are counted live from the
   file. With 392 tracks the list renders in full; the genre chips are
   how you narrow it down. Every row is likeable (heart, this device
   only), shareable (shares the row's YouTube link — a working link)
   and saveable (Add to playlist — saved into your own My Playlists
   with its title and link; liked songs never enter the P.S AI
   Playlist, which is data/ps-playlists.json only). */
(function () {
  "use strict";
  var root = document.getElementById("liked-songs-list");
  if (!root) return;
  var chipsRoot = document.getElementById("liked-songs-genres");

  var HEARTS_KEY = "ps-liked-hearts";
  function readHearts() {
    try {
      var raw = localStorage.getItem(HEARTS_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function writeHearts(list) {
    try { localStorage.setItem(HEARTS_KEY, JSON.stringify(list)); } catch (e) {}
  }
  // Shared registry so My Playlists can save these rows with their
  // real title/artist/link (see js/ps-user-playlists.js).
  window.PSExternalTracks = window.PSExternalTracks || {};
  function registerExternal(t) {
    var id = 'liked-' + t.id;
    window.PSExternalTracks[id] = {
      title: t.title || '', artist: t.artist || '',
      youtube: t.youtube || '', genre: t.genre || ''
    };
    return id;
  }
  function shareRow(t, btn) {
    var text = (t.title || 'A song') + (t.artist ? ' — ' + t.artist : '') + ' · Pleading Sanity';
    var url = t.youtube || 'https://pleadingsanity.co.uk/music/';
    var done = function (msg) {
      if (!btn) return;
      var old = btn.textContent;
      btn.textContent = msg;
      setTimeout(function () { btn.textContent = old; }, 1800);
    };
    var payload = text + ' ' + url;
    if (navigator.share) {
      navigator.share({ title: 'Pleading Sanity Music', text: text, url: url })
        .then(function () { done('Shared'); })
        .catch(function () { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(payload).then(function () { done('Link copied'); }, function () { done('Share'); }); else done('Share'); });
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(payload).then(function () { done('Link copied'); }, function () { done('Share'); });
    } else done('Share');
  }

  var NOTE_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M9 18V6l10-2v11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="16.5" cy="15" r="2.5" fill="currentColor"/></svg>';

  var allTracks = [];
  var selected = null;
  var hearts = readHearts();

  function genreOf(t) {
    return (t.genre && window.PSMusicGenres) ? t.genre : "everything-else";
  }

  function renderChips() {
    if (!chipsRoot || !window.PSMusicGenres) return;
    var counts = {};
    allTracks.forEach(function (t) {
      var g = genreOf(t);
      counts[g] = (counts[g] || 0) + 1;
    });
    var order = (window.PSMusicGenres.fallback || []).map(function (g) { return g.slug; });
    var genres = order.filter(function (slug) { return counts[slug]; })
      .map(function (slug) { return { slug: slug, count: counts[slug] }; });
    window.PSMusicGenres.renderChips(chipsRoot, genres, selected, function (slug) {
      selected = slug;
      renderChips();
      renderList();
    });
  }

  function renderList() {
    var shown = allTracks.filter(function (t) {
      return selected === null || genreOf(t) === selected;
    });
    var list = document.createElement("div");
    list.className = "ps-liked-list";
    if (!shown.length) {
      list.innerHTML = "<p class=\"note\">Nothing in this genre yet.</p>";
    }
    shown.forEach(function (t) {
      var row = document.createElement("div");
      row.className = "ps-track-row";
      var link = document.createElement("a");
      link.className = "ps-track-row-link";
      link.href = t.youtube;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", t.title + " by " + t.artist +
        (t.official ? " — plays in the official YouTube player"
                    : " — search for this song on YouTube"));
      link.innerHTML =
        '<span class="ps-track-thumb" aria-hidden="true">' + NOTE_SVG + "</span>" +
        '<span class="ps-track-meta"><span class="ps-track-title"></span>' +
        '<span class="ps-track-artist"></span>' +
        '<span class="ps-track-tag"></span></span>';
      link.querySelector(".ps-track-title").textContent = t.title;
      link.querySelector(".ps-track-artist").textContent = t.artist;
      var tag = link.querySelector(".ps-track-tag");
      tag.textContent = t.genreLabel || (window.PSMusicGenres ? window.PSMusicGenres.labelFor(genreOf(t)) : genreOf(t));
      tag.style.setProperty("--genre-colour", window.PSMusicGenres ? window.PSMusicGenres.colourFor(genreOf(t)) : "#71717a");
      if (!t.official) {
        var searchNote = document.createElement("span");
        searchNote.className = "ps-track-search-note";
        searchNote.textContent = "YouTube search";
        link.querySelector(".ps-track-meta").appendChild(searchNote);
      }
      row.appendChild(link);
      var heart = document.createElement("button");
      heart.type = "button";
      heart.className = "ps-track-heart";
      heart.setAttribute("aria-pressed", hearts.indexOf(t.id) !== -1 ? "true" : "false");
      heart.setAttribute("aria-label", "Like " + t.title + " on this device");
      heart.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.6 5.2 5.2 0 0 1 21.3 12C19 16.6 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
      heart.addEventListener("click", function () {
        var now = readHearts();
        var at = now.indexOf(t.id);
        if (at === -1) { now.push(t.id); heart.setAttribute("aria-pressed", "true"); }
        else { now.splice(at, 1); heart.setAttribute("aria-pressed", "false"); }
        writeHearts(now);
      });
      row.appendChild(heart);
      var extId = registerExternal(t);
      var shareBtn = document.createElement("button");
      shareBtn.type = "button";
      shareBtn.className = "ps-track-share";
      shareBtn.textContent = "Share";
      shareBtn.setAttribute("aria-label", "Share " + t.title + " by " + t.artist);
      shareBtn.addEventListener("click", function () { shareRow(t, shareBtn); });
      row.appendChild(shareBtn);
      var saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "ps-track-addpl";
      saveBtn.textContent = "Add to playlist";
      saveBtn.setAttribute("aria-label", "Add " + t.title + " to one of your playlists");
      saveBtn.setAttribute("data-ps-add-playlist", extId);
      row.appendChild(saveBtn);
      list.appendChild(row);
    });
    root.innerHTML = "";
    root.appendChild(list);
    var count = document.getElementById("liked-songs-count");
    if (count) {
      count.textContent = selected === null
        ? "Showing all " + shown.length + " liked songs."
        : "Showing " + shown.length + " liked songs in " +
          (window.PSMusicGenres ? window.PSMusicGenres.labelFor(selected) : selected) + ".";
    }
  }

  fetch("/data/liked-songs.json", { cache: "force-cache" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (data) {
      allTracks = (data && data.tracks) || [];
      if (!allTracks.length) {
        root.innerHTML = "<p class=\"note\">No liked songs yet — check back soon.</p>";
        return;
      }
      renderChips();
      renderList();
    })
    .catch(function () {
      root.innerHTML = "<p class=\"note\">Liked songs could not be loaded right now. Try reloading the page.</p>";
    });
})();
