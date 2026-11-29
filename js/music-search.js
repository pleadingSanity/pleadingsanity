/* Pleading Sanity — Browse by genre + search, 28 Nov 2026.
   Powers the "Browse by genre" section on /music/: a time-aware greeting,
   genre cards with real counts, genre chips, and a search box that searches
   track titles and artists across the three collections — the P.S AI
   Playlist, Liked Songs and the Insane Radio library.
   The collections are NEVER mixed into one playlist: results stay grouped
   under their own headings, with their own rules. P.S AI rows play in the
   site player (window.PSRadio) and are labelled AI-generated. Liked and
   radio rows link out to official YouTube (or a YouTube search where no
   video was verified). No figures are invented — the data has none, so
   none are shown. Search and genre filtering happen on this device;
   nothing is sent anywhere.
   New liked songs slot into their genre automatically, because the counts
   and rows are built live from the data files. */
(function () {
  "use strict";
  var section = document.getElementById("browse-genres");
  if (!section) return;

  var searchInput = document.getElementById("music-search");
  var chipsRoot = document.getElementById("genre-chips");
  var cardsRoot = document.getElementById("genre-cards");
  var resultsRoot = document.getElementById("genre-results");
  var statusEl = document.getElementById("genre-status");
  var greetEl = document.getElementById("genre-greeting");

  var G = window.PSMusicGenres || null;
  var selected = null;
  var query = "";
  var loaded = { ai: [], liked: [], radio: [] };
  var loadFailed = [];

  function norm(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function setGreeting() {
    if (!greetEl) return;
    var h = new Date().getHours();
    var word = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    greetEl.textContent = word + " — pick a genre, or search for a song.";
  }

  function aiGenres(track) {
    if (!G) return ["everything-else"];
    return G.normaliseGenre(track.genre || "");
  }

  function radioGenres(track) {
    if (!G) return ["everything-else"];
    return G.normaliseGenre(track.genre || "");
  }

  function likedGenres(track) {
    return [track.genre || "everything-else"];
  }

  /* Count tracks per genre across all three collections. */
  function genreCounts() {
    var counts = {};
    function add(slugs) {
      slugs.forEach(function (s) { counts[s] = (counts[s] || 0) + 1; });
    }
    loaded.ai.forEach(function (t) { add(aiGenres(t)); });
    loaded.liked.forEach(function (t) { add(likedGenres(t)); });
    loaded.radio.forEach(function (t) { add(radioGenres(t)); });
    return counts;
  }

  function matches(t, q) {
    if (!q) return true;
    var hay = norm(t.title + " " + (t.artist || ""));
    return q.split(" ").every(function (w) { return w && hay.indexOf(w) !== -1; });
  }

  function inGenre(slugs) {
    if (selected === null) return true;
    return slugs.indexOf(selected) !== -1;
  }

  function radio() { return window.PSRadio || null; }

  function playAi(track) {
    var r = radio();
    if (r && r.play) {
      r.play(track.id);
      if (statusEl) statusEl.textContent = "Playing " + track.title + " — see the player above.";
    } else {
      var target = document.getElementById("ps-ai-section");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      if (statusEl) statusEl.textContent = "Find " + track.title + " in the P.S AI Playlist below.";
    }
  }

  function rowButton(track, source) {
    var row = el("div", "ps-track-row");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ps-track-row-link";
    var label = track.title + " by " + (track.artist || "Pleading Socially");
    if (source === "ai") {
      btn.setAttribute("aria-label", "Play " + label + " (AI-generated)");
      btn.addEventListener("click", function () { playAi(track); });
    } else {
      btn.setAttribute("aria-label", label + " — opens on YouTube");
      btn.addEventListener("click", function () {
        var url;
        if (track.youtubeId) {
          url = "https://www.youtube.com/watch?v=" + track.youtubeId;
        } else {
          url = track.youtube || track.supportLink ||
            "https://www.youtube.com/results?search_query=" +
            encodeURIComponent((track.artist || "") + " " + track.title);
        }
        window.open(url, "_blank", "noopener");
      });
    }
    var meta = el("span", "ps-track-meta");
    meta.appendChild(el("span", "ps-track-title", track.title));
    meta.appendChild(el("span", "ps-track-artist", track.artist || "Pleading Socially"));
    var tagText = "AI-generated";
    var tagColour = null;
    if (source !== "ai") {
      if (track.genreLabel) {
        tagText = track.genreLabel;
      } else if (G) {
        var slugs = G.normaliseGenre(track.genre || "");
        tagText = G.labelFor(slugs[0]);
        tagColour = G.colourFor(slugs[0]);
      } else {
        tagText = "";
      }
    }
    var tag = el("span", "ps-track-tag", tagText);
    if (source !== "ai" && G) tag.style.setProperty("--genre-colour", tagColour || G.colourFor((track.genre && track.genre) || "everything-else"));
    meta.appendChild(tag);
    btn.appendChild(meta);
    row.appendChild(btn);
    return row;
  }

  function groupSection(heading, note, rows) {
    var group = el("section", "ps-genre-group");
    group.appendChild(el("h4", "ps-genre-group-title", heading + " · " + rows.length + (rows.length === 1 ? " track" : " tracks")));
    if (note) group.appendChild(el("p", "note", note));
    var list = el("div", "ps-liked-list");
    rows.forEach(function (row) { list.appendChild(row); });
    group.appendChild(list);
    return group;
  }

  function renderResults() {
    if (!resultsRoot) return;
    resultsRoot.textContent = "";
    var q = norm(query);
    var aiRows = loaded.ai.filter(function (t) { return inGenre(aiGenres(t)) && matches(t, q); })
      .map(function (t) { return rowButton(t, "ai"); });
    var likedRows = loaded.liked.filter(function (t) { return inGenre(likedGenres(t)) && matches(t, q); })
      .map(function (t) { return rowButton(t, "liked"); });
    var radioRows = loaded.radio.filter(function (t) { return inGenre(radioGenres(t)) && matches(t, q); })
      .map(function (t) { return rowButton(t, "radio"); });
    var total = aiRows.length + likedRows.length + radioRows.length;

    if (selected === null && !q) {
      resultsRoot.appendChild(el("p", "note",
        "Pick a genre above, or type a song or artist into the search box. " +
        "The P.S AI Playlist, Liked Songs and the radio library stay separate — " +
        "results are grouped, never mixed into one list."));
      if (statusEl) statusEl.textContent = "";
      return;
    }
    if (!total) {
      resultsRoot.appendChild(el("p", "note",
        "Nothing found" + (selected && G ? " in " + G.labelFor(selected) : "") +
        (q ? " for \u201C" + query.trim() + "\u201D" : "") + ". Try another genre or spelling."));
      if (statusEl) statusEl.textContent = "";
      return;
    }
    if (aiRows.length) {
      resultsRoot.appendChild(groupSection("P.S AI Playlist",
        "Original AI-generated music from Pleading Socially. Tap a track to play it here.", aiRows));
    }
    if (likedRows.length) {
      resultsRoot.appendChild(groupSection("Liked Songs",
        "Shane\u2019s liked songs — other artists\u2019 tracks, opening on YouTube. Never mixed with the P.S AI Playlist.", likedRows));
    }
    if (radioRows.length) {
      resultsRoot.appendChild(groupSection("Insane Radio library",
        "The radio library. Tracks with a video play on YouTube; the rest open a YouTube search — never a dead play button.", radioRows));
    }
    if (statusEl) {
      statusEl.textContent = "Showing " + total + " track" + (total === 1 ? "" : "s") +
        (selected && G ? " in " + G.labelFor(selected) : "") + (q ? " matching \u201C" + query.trim() + "\u201D" : "") + ".";
    }
  }

  function renderCards() {
    if (!cardsRoot || !G) return;
    var counts = genreCounts();
    var order = (G.fallback || []).map(function (g) { return g.slug; });
    cardsRoot.textContent = "";
    order.forEach(function (slug) {
      var count = counts[slug] || 0;
      if (!count) return;
      var card = document.createElement("button");
      card.type = "button";
      card.className = "ps-genre-card";
      card.style.setProperty("--genre-colour", G.colourFor(slug));
      card.setAttribute("aria-pressed", selected === slug ? "true" : "false");
      card.innerHTML = "";
      var name = el("span", "ps-genre-card-name", G.labelFor(slug));
      var num = el("span", "ps-genre-card-count", count + (count === 1 ? " track" : " tracks"));
      card.appendChild(name);
      card.appendChild(num);
      card.addEventListener("click", function () {
        selected = (selected === slug) ? null : slug;
        renderAll();
        if (resultsRoot) resultsRoot.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      cardsRoot.appendChild(card);
    });
  }

  function renderChips() {
    if (!chipsRoot || !G) return;
    var counts = genreCounts();
    var order = (G.fallback || []).map(function (g) { return g.slug; });
    var genres = order.filter(function (slug) { return counts[slug]; })
      .map(function (slug) { return { slug: slug, count: counts[slug] }; });
    G.renderChips(chipsRoot, genres, selected, function (slug) {
      selected = slug;
      renderAll();
    });
  }

  function renderAll() {
    renderCards();
    renderChips();
    renderResults();
  }

  function loadAll() {
    var jobs = [
      fetch("/data/ps-playlists.json", { cache: "force-cache" })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (data) {
          var lists = (data && data.playlists) || [];
          var ai = lists.filter(function (p) { return p.id === "ps-ai"; })[0];
          loaded.ai = (ai && ai.tracks) || [];
        })
        .catch(function () { loadFailed.push("P.S AI Playlist"); }),
      fetch("/data/liked-songs.json", { cache: "force-cache" })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (data) { loaded.liked = (data && data.tracks) || []; })
        .catch(function () { loadFailed.push("Liked Songs"); }),
      fetch("/data/radio-library.json", { cache: "force-cache" })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (data) { loaded.radio = (data && data.tracks) || []; })
        .catch(function () { loadFailed.push("radio library"); })
    ];
    Promise.all(jobs).then(function () {
      if (loadFailed.length && statusEl) {
        statusEl.textContent = "Some music could not be loaded just now (" + loadFailed.join(", ") + "). Try reloading the page.";
      }
      renderAll();
    });
  }

  setGreeting();
  if (searchInput) {
    var timer = null;
    searchInput.addEventListener("input", function () {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        query = searchInput.value || "";
        renderResults();
      }, 150);
    });
    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { searchInput.value = ""; query = ""; renderResults(); }
    });
  }
  loadAll();
})();
