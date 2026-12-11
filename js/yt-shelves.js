/* Genre shelves and My Liked Mix. YouTube audio stays inside the official player. */
import { SHELVES, LIKED_MIX_ART, artForShelf, shuffle, buildLikedMix } from "/js/music-catalog.js";

const DESK_KEY = "ps-music-desk-v1";
const root = document.getElementById("ps-yt-shelves");
if (root) boot();

function desk() {
  try {
    const value = JSON.parse(localStorage.getItem(DESK_KEY) || "{}");
    return value && typeof value === "object" ? value : {};
  } catch (error) {
    return {};
  }
}

function writeDesk(patch) {
  const next = { ...desk(), ...patch };
  try { localStorage.setItem(DESK_KEY, JSON.stringify(next)); } catch (error) { /* private mode */ }
  document.dispatchEvent(new CustomEvent("ps-music-desk", { detail: next }));
  return next;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function artImg(art, slot) {
  const img = document.createElement("img");
  img.src = art.src;
  img.alt = art.alt;
  img.width = art.width;
  img.height = art.height;
  img.loading = "lazy";
  img.decoding = "async";
  img.setAttribute("data-art-slot", slot);
  return img;
}

function thumb(video) {
  const img = document.createElement("img");
  img.src = "https://i.ytimg.com/vi/" + video.id + "/hqdefault.jpg";
  img.alt = "";
  img.width = 480;
  img.height = 360;
  img.loading = "lazy";
  img.decoding = "async";
  // A dead/removed YouTube video 404s its thumbnail (seen 11 Dec 2026:
  // the CDN answer flaps between the real thumb and a 404 placeholder).
  // Fall back once to the shelf's own verified in-repo cover art so the
  // card never shows a broken image; the player itself is untouched.
  img.addEventListener("error", () => {
    const art = artForShelf(video.shelf || "hip-hop");
    if (art && art.src && img.getAttribute("src") !== art.src) {
      img.setAttribute("src", art.src);
      img.alt = art.alt || "";
    }
  }, { once: true });
  return img;
}

function pageBase() {
  const path = location.pathname || "";
  if (path.indexOf("sanity-songs") !== -1) return "https://pleadingsanity.co.uk/sanity-songs.html";
  if (path.indexOf("insane-radio") !== -1) return "https://pleadingsanity.co.uk/insane-radio.html";
  return "https://pleadingsanity.co.uk/music/index.html";
}

async function boot() {
  const here = pageBase();
  let data;
  try {
    const res = await fetch("/data/shane-youtube.json", { credentials: "same-origin" });
    if (!res.ok) throw new Error("catalogue");
    data = await res.json();
  } catch (error) {
    root.appendChild(el("p", "ps-shelf-note", "The channel catalogue did not load. The P.S AI Playlist above still plays."));
    return;
  }
  const playlists = Array.isArray(data.playlists) ? data.playlists : [];
  const pool = [];
  for (const playlist of playlists) {
    for (const video of playlist.videos || []) pool.push({ ...video, playlist: playlist.title });
  }
  for (const video of data.likedEmbeds || []) pool.push(video);
  const mixSource = buildLikedMix(pool);
  const counts = {};
  for (const video of pool) counts[video.shelf] = (counts[video.shelf] || 0) + 1;

  root.appendChild(el("p", "ps-shelf-note", "Public music from @shanecooper1872 and @thecreatormma5440. Other artists stay in the official YouTube player. YouTube's private Liked videos list could not be read, so it is not invented. The public Favourites playlist is included where embedding is allowed."));

  const rail = el("div", "ps-genre-rail");
  rail.setAttribute("role", "group");
  rail.setAttribute("aria-label", "Genre shelves");
  let active = "all";
  const picks = [];
  function addPick(id, label, art, count) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ps-genre-pick";
    button.setAttribute("data-art-slot", id);
    button.appendChild(artImg(art, id));
    button.appendChild(el("span", "", label));
    button.appendChild(el("small", "", count ? String(count) : "None yet"));
    button.setAttribute("data-ps-share", "shelf");
    button.setAttribute("data-ps-title", label);
    button.setAttribute("data-ps-url", here + "?shelf=" + encodeURIComponent(id));
    button.setAttribute("aria-pressed", id === active ? "true" : "false");
    if (!count && id !== "all" && id !== "mix") button.disabled = true;
    button.addEventListener("click", () => {
      active = id;
      shown.n = 12;
      for (const pick of picks) pick.setAttribute("aria-pressed", pick === button ? "true" : "false");
      paintVideos();
    });
    picks.push(button);
    rail.appendChild(button);
  }
  addPick("all", "All music", LIKED_MIX_ART, mixSource.length);
  for (const shelf of SHELVES) addPick(shelf.id, shelf.label, artForShelf(shelf.id), counts[shelf.id] || 0);
  root.appendChild(rail);

  const cards = el("div", "ps-shelf-grid");
  for (const playlist of playlists) {
    const tally = {};
    for (const video of playlist.videos || []) tally[video.shelf] = (tally[video.shelf] || 0) + 1;
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
    const art = artForShelf(top ? top[0] : "hip-hop");
    const card = el("article", "ps-playlist-card");
    card.setAttribute("data-art-slot", "playlist-" + playlist.id);
    card.appendChild(artImg(art, "playlist-" + playlist.id));
    card.appendChild(el("strong", "", playlist.title));
    card.appendChild(el("p", "ps-shelf-note", (playlist.videos || []).length + " embeddable songs. Press a song to play it here."));
    const open = document.createElement("a");
    open.href = playlist.url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.textContent = "Open this playlist on YouTube";
    card.setAttribute("data-ps-share", "playlist");
    card.setAttribute("data-ps-title", playlist.title);
    card.setAttribute("data-ps-url", here + "?playlist=" + encodeURIComponent(playlist.id));
    card.appendChild(open);
    cards.appendChild(card);
  }
  root.appendChild(cards);

  const panel = el("div", "ps-mix-panel");
  const mixArt = artImg(LIKED_MIX_ART, "my-liked-mix");
  mixArt.className = "ps-mix-cover";
  panel.appendChild(mixArt);
  panel.appendChild(el("h3", "", "My Liked Mix"));
  panel.appendChild(el("p", "ps-shelf-note", "One shuffle of the embeddable songs from Shane's public playlists and Favourites. Skip, next and reshuffle stay on this page. The equaliser cannot change a YouTube video — that only applies to P.S audio files."));
  const controls = el("div", "ps-mix-row");
  const playMix = el("button", "ps-mix-btn", "Play My Liked Mix");
  playMix.type = "button";
  playMix.setAttribute("data-ps-share", "playlist");
  playMix.setAttribute("data-ps-title", "My Liked Mix");
  playMix.setAttribute("data-ps-url", here + "?mix=1");
  const prev = el("button", "ps-mix-btn", "Previous");
  prev.type = "button";
  const next = el("button", "ps-mix-btn", "Next");
  next.type = "button";
  const again = el("button", "ps-mix-btn", "Reshuffle");
  again.type = "button";
  controls.append(playMix, prev, next, again);
  panel.appendChild(controls);
  const now = el("p", "ps-shelf-note", "Nothing playing yet.");
  now.id = "ps-yt-now";
  now.setAttribute("role", "status");
  panel.appendChild(now);
  const frameSlot = el("div", "ps-yt-slot");
  panel.appendChild(frameSlot);
  root.appendChild(panel);

  const list = el("div", "ps-shelf-grid");
  list.id = "ps-yt-videos";
  root.appendChild(list);

  let queue = [];
  let index = -1;
  let frame = null;
  const shown = { n: 12 };

  function currentVideos() {
    if (active === "all" || active === "mix") return pool.filter((video) => /^[A-Za-z0-9_-]{11}$/.test(video.id));
    return pool.filter((video) => video.shelf === active);
  }

  function paintVideos() {
    list.replaceChildren();
    const videos = currentVideos();
    const slice = videos.slice(0, shown.n);
    if (!slice.length) {
      list.appendChild(el("p", "ps-shelf-note", "No embeddable songs in this shelf from the public playlists."));
      return;
    }
    for (const video of slice) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ps-video-card";
      button.appendChild(thumb(video));
      const meta = el("span", "");
      meta.appendChild(el("span", "", video.title || "Untitled"));
      meta.appendChild(el("small", "", (video.artist || "YouTube") + " · official player"));
      button.appendChild(meta);
      button.setAttribute("aria-label", "Play " + (video.title || "track") + " in the YouTube player");
      button.setAttribute("data-ps-share", "song");
      button.setAttribute("data-ps-title", video.title || "Track");
      button.setAttribute("data-ps-artist", video.artist || "");
      button.setAttribute("data-ps-url", here + "?track=" + encodeURIComponent(video.id));
      button.addEventListener("click", () => {
        queue = videos.slice();
        index = Math.max(0, queue.findIndex((item) => item.id === video.id));
        playAt(index, true);
      });
      list.appendChild(button);
    }
    if (videos.length > slice.length) {
      const more = el("button", "ps-mix-btn", "Show more");
      more.type = "button";
      more.addEventListener("click", () => { shown.n += 12; paintVideos(); });
      list.appendChild(more);
    }
  }

  function playAt(nextIndex, auto) {
    if (!queue.length) return;
    index = (nextIndex + queue.length) % queue.length;
    const video = queue[index];
    if (!frame) {
      frame = document.createElement("iframe");
      frame.id = "ps-yt-frame";
      frame.className = "ps-yt-frame";
      frame.allow = "encrypted-media; picture-in-picture";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.setAttribute("allowfullscreen", "");
      frameSlot.appendChild(frame);
      frame.addEventListener("load", () => {
        try {
          frame.contentWindow.postMessage(JSON.stringify({ event: "listening", id: "ps-yt-frame", channel: "widget" }), "https://www.youtube-nocookie.com");
        } catch (error) { /* player not ready */ }
      });
    }
    frame.title = "YouTube player: " + (video.title || "track");
    frame.src = "https://www.youtube-nocookie.com/embed/" + video.id + "?rel=0&modestbranding=1&playsinline=1" + (auto ? "&autoplay=1" : "");
    now.textContent = "Playing " + (video.title || "track") + (video.artist ? " — " + video.artist : "") + ". YouTube audio cannot use the P.S equaliser.";
    document.dispatchEvent(new CustomEvent("ps-audio-focus", { detail: { source: "yt-mix" } }));
  }

  function startMix() {
    const settings = desk();
    queue = settings.shuffle === false ? mixSource.slice() : shuffle(mixSource);
    if (!queue.length) {
      now.textContent = "No embeddable songs were available for the mix.";
      return;
    }
    index = 0;
    playAt(0, true);
  }

  playMix.addEventListener("click", startMix);
  next.addEventListener("click", () => { if (queue.length) playAt(index + 1, true); });
  prev.addEventListener("click", () => { if (queue.length) playAt(index - 1, true); });
  again.addEventListener("click", () => { writeDesk({ shuffle: true }); startMix(); });

  window.addEventListener("message", (event) => {
    if (!frame || (event.origin !== "https://www.youtube.com" && event.origin !== "https://www.youtube-nocookie.com")) return;
    let payload = event.data;
    if (typeof payload === "string") {
      try { payload = JSON.parse(payload); } catch (error) { return; }
    }
    const state = payload && (payload.event === "onStateChange" ? payload.info : payload.info && payload.info.playerState);
    if (state !== 0) return;
    const settings = desk();
    if (settings.repeat === "one") { playAt(index, true); return; }
    if (settings.autoplayNext === false) {
      now.textContent = "Stopped at the end of the song. Autoplay next is off.";
      return;
    }
    if (index + 1 >= queue.length && settings.repeat !== "all") {
      now.textContent = "End of this queue.";
      return;
    }
    playAt(index + 1, true);
  });

  document.addEventListener("ps-audio-stop", () => {
    if (frame) frame.removeAttribute("src");
    now.textContent = "Stopped.";
  });
  document.addEventListener("ps-audio-focus", (event) => {
    if (!event.detail || event.detail.source === "yt-mix" || !frame) return;
    frame.removeAttribute("src");
  });

  paintVideos();
  const params = new URLSearchParams(location.search);
  const shelfId = params.get("shelf");
  const videoId = params.get("track");
  const playlistId = params.get("playlist");
  if (shelfId) {
    const pick = picks.find((button) => button.getAttribute("data-art-slot") === shelfId);
    if (pick && !pick.disabled) pick.click();
  }
  if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    const video = pool.find((item) => item.id === videoId);
    if (video) {
      queue = pool.filter((item) => /^[A-Za-z0-9_-]{11}$/.test(item.id));
      index = Math.max(0, queue.findIndex((item) => item.id === videoId));
      playAt(index, false);
      now.textContent = "Ready — " + (video.title || "track") + ". Press play in the YouTube player. A shared link does not start the sound.";
    }
  } else if (params.get("mix") === "1") {
    now.textContent = "My Liked Mix is ready. Press play when you want sound.";
    panel.scrollIntoView({ block: "center" });
  }
  if (playlistId) {
    const card = cards.querySelector('[data-ps-url*="' + playlistId + '"]');
    if (card) card.scrollIntoView({ block: "center" });
  }
}
