/* Pleading Sanity — shared music genres, 28 Nov 2026.
   One genre registry for the whole music page: the P.S AI Playlist, Liked
   Songs and the Insane Radio library all use the same slugs and labels.
   Source of truth is /data/music-genres.json; the FALLBACK below is a copy
   of it, so the page still works if the fetch fails. New liked songs slot
   in by adding a `genre` slug to the track in data/liked-songs.json.
   normaliseGenre() maps the many spellings found in the data files
   ("hiphop", "UK garage / grime", "90s Clubland", "R&B") onto registry
   slugs. Nothing here invents counts, durations or links. */
(function () {
  "use strict";

  var FALLBACK = [
    { slug: "grime", label: "Grime", colour: "#0ea5e9" },
    { slug: "hip-hop", label: "Hip-Hop", colour: "#00fff0" },
    { slug: "uk-garage", label: "UK Garage", colour: "#22d3ee" },
    { slug: "deep-house", label: "Deep House", colour: "#cbd5e1" },
    { slug: "tech-house", label: "Tech House", colour: "#d97706" },
    { slug: "hip-hop-house", label: "Hip-Hop House", colour: "#fcd34d" },
    { slug: "clubland", label: "90s Clubland", colour: "#f59e0b" },
    { slug: "dancehall", label: "Dancehall", colour: "#f97316" },
    { slug: "reggae", label: "Reggae", colour: "#22c55e" },
    { slug: "rnb", label: "R&B", colour: "#5eead4" },
    { slug: "house", label: "House", colour: "#38bdf8" },
    { slug: "electronic", label: "Electronic", colour: "#14b8a6" },
    { slug: "drum-and-bass", label: "Drum & Bass", colour: "#dc2626" },
    { slug: "rock", label: "Rock", colour: "#ef4444" },
    { slug: "pop", label: "Pop", colour: "#94a3b8" },
    { slug: "soca", label: "Soca", colour: "#fbbf24" },
    { slug: "everything-else", label: "Everything else", colour: "#71717a" }
  ];

  var ALIASES = {
    "hiphop": "hip-hop", "hip hop": "hip-hop",
    "uk garage": "uk-garage", "garage": "uk-garage",
    "deep house": "deep-house", "tech house": "tech-house",
    "hiphop house": "hip-hop-house", "hip-hop house": "hip-hop-house",
    "90s clubland": "clubland", "90's clubland": "clubland", "clubland": "clubland",
    "r&b": "rnb", "rhythm and blues": "rnb",
    "drum and bass": "drum-and-bass", "drum & bass": "drum-and-bass",
    "dnb": "drum-and-bass", "d&b": "drum-and-bass",
    "edm": "electronic", "dance": "electronic"
  };

  var registry = null;
  var registryPromise = null;

  function bySlug(list, slug) {
    for (var i = 0; i < list.length; i++) if (list[i].slug === slug) return list[i];
    return null;
  }

  /* Map one raw genre string (or a slash-separated pair like
     "UK garage / grime") onto registry slugs. Unknown strings come back
     as "everything-else" — never forced into a wrong genre. */
  function normaliseGenre(raw) {
    if (!raw) return ["everything-else"];
    var out = [];
    var parts = String(raw).split("/");
    for (var i = 0; i < parts.length; i++) {
      var key = parts[i].trim().toLowerCase().replace(/[^a-z0-9& ]+/g, "").replace(/\s+/g, " ").trim();
      var slug = ALIASES[key] || key.replace(/ /g, "-");
      if (!bySlug(FALLBACK, slug)) slug = "everything-else";
      if (out.indexOf(slug) === -1) out.push(slug);
    }
    return out;
  }

  function labelFor(slug) {
    var g = bySlug(registry || FALLBACK, slug);
    return g ? g.label : slug;
  }

  function colourFor(slug) {
    var g = bySlug(registry || FALLBACK, slug);
    return g ? g.colour : "#71717a";
  }

  function loadRegistry() {
    if (registryPromise) return registryPromise;
    registryPromise = fetch("/data/music-genres.json", { cache: "force-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        if (data && Array.isArray(data.genres) && data.genres.length) registry = data.genres;
        return registry || FALLBACK;
      })
      .catch(function () { return FALLBACK; });
    return registryPromise;
  }

  /* Build genre chip buttons into a container. genres is an array of
     { slug, count } in display order; selected is the active slug or null
     for All; onSelect(slug|null) fires on tap. Counts come from the
     caller's data — this helper never invents them. */
  function renderChips(container, genres, selected, onSelect) {
    if (!container) return;
    container.textContent = "";
    container.className = container.className.replace(/\bps-genre-chips\b/g, "").trim() + " ps-genre-chips";
    var all = document.createElement("button");
    all.type = "button";
    all.className = "ps-genre-chip" + (selected === null ? " is-active" : "");
    all.setAttribute("aria-pressed", selected === null ? "true" : "false");
    var total = 0;
    genres.forEach(function (g) { total += g.count || 0; });
    all.textContent = "All · " + total;
    all.addEventListener("click", function () { onSelect(null); });
    container.appendChild(all);
    genres.forEach(function (g) {
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "ps-genre-chip" + (selected === g.slug ? " is-active" : "");
      chip.setAttribute("aria-pressed", selected === g.slug ? "true" : "false");
      chip.style.setProperty("--genre-colour", colourFor(g.slug));
      chip.textContent = labelFor(g.slug) + " · " + (g.count || 0);
      chip.addEventListener("click", function () { onSelect(g.slug); });
      container.appendChild(chip);
    });
  }

  window.PSMusicGenres = {
    fallback: FALLBACK,
    normaliseGenre: normaliseGenre,
    labelFor: labelFor,
    colourFor: colourFor,
    loadRegistry: loadRegistry,
    renderChips: renderChips
  };
})();
