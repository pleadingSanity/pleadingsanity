/* Shared music-shelf rules for Shane's public YouTube catalogue.
   Title and playlist-name classification only. No BPM is guessed.
   Safe to import from Node and from the music pages. */
export const SHELVES = [
  {
    id: "uk-garage",
    label: "UK garage",
    genre: "uk-garage",
    src: "/images/music/genres/uk-garage.webp",
    alt: "Invented UK garage vocalist at a microphone on a dark club stage, lit with teal rim light and amber haze under a starlit skylight."
  },
  {
    id: "speed-garage-bassline",
    label: "Speed garage / bassline",
    genre: "uk-garage",
    src: "/images/music/genres/speed-garage-bassline.webp",
    alt: "Invented bassline MC leaning into a microphone in front of a wall of glowing speakers, teal rim light and amber heat haze."
  },
  {
    id: "grime",
    label: "Grime",
    genre: "grime",
    src: "/images/music/genres/grime.webp",
    alt: "Invented grime MC holding a microphone under hard teal rim light, with a night tower-block skyline and stars behind him."
  },
  {
    id: "uk-rap",
    label: "UK rap",
    genre: "hip-hop",
    src: "/images/music/genres/uk-rap.webp",
    alt: "Invented UK rapper on a night rooftop, silver chain catching teal rim light, city skyline and star field behind."
  },
  {
    id: "90s-hip-hop",
    label: "90s hip-hop",
    genre: "hip-hop",
    src: "/images/music/genres/90s-hip-hop.webp",
    alt: "Invented 1990s hip-hop crew standing around a silver boombox as silhouettes against a star field, lit with teal and amber."
  },
  {
    id: "deep-house-clubland",
    label: "Deep house / Clubland",
    genre: "deep-house",
    src: "/images/music/genres/deep-house-clubland.webp",
    alt: "Invented Clubland DJ at silver decks in warm amber haze, with teal pin-spots and cosmic dust in a dark club."
  },
  {
    id: "tech-house",
    label: "Tech house",
    genre: "tech-house",
    src: "/images/music/genres/tech-house.webp",
    alt: "Invented tech-house DJ at a precise silver deck setup in a dark warehouse, teal light strips receding into depth."
  },
  {
    id: "dancehall",
    label: "Reggae / dancehall",
    genre: "dancehall",
    src: "/images/music/genres/dancehall.webp",
    alt: "Invented dancehall selector with a microphone in front of a towering sound system, crowd hands in the foreground, amber haze and teal rim light under a star field."
  }
];

export const LIKED_MIX_ART = {
  src: "/images/music/genres/my-liked-mix.webp",
  width: 800,
  height: 800,
  alt: "Crowd hands reaching toward a glowing cosmic heart formed from a teal audio waveform, with an amber core against a star field."
};

export const FALLBACK_ART = {
  "hip-hop": {
    src: "/images/radio/cover-oldschool.webp",
    width: 600,
    height: 600,
    alt: "Night-sky cover for hip-hop tracks that are not filed on the 1990s shelf."
  },
  rnb: {
    src: "/images/radio/cover-rnb.webp",
    width: 600,
    height: 600,
    alt: "Soft night cover for rhythm and blues tracks."
  },
  electronic: {
    src: "/images/radio/cover-eclectic.webp",
    width: 600,
    height: 600,
    alt: "Night cover for electronic tracks that are not house or garage."
  },
  "everything-else": {
    src: "/images/radio/cover-eclectic.webp",
    width: 600,
    height: 600,
    alt: "Night cover for tracks that do not sit in one genre shelf."
  }
};

const SHELF_BY_ID = Object.fromEntries(SHELVES.map((shelf) => [shelf.id, shelf]));

export function artForShelf(id) {
  const shelf = SHELF_BY_ID[id];
  if (shelf) return { src: shelf.src, alt: shelf.alt, width: 800, height: 800, slot: shelf.id };
  const fallback = FALLBACK_ART[id] || FALLBACK_ART["everything-else"];
  return { ...fallback, slot: id || "everything-else" };
}

const NOT_MUSIC = /\b(gameplay|let'?s play|walkthrough|playthrough|speedrun|unboxing|mukbang|cooking|jalapeñ?o|photograph|documentary|joe rogan|e-?\s?cig|cannabis|kief|bagwork|first look|ufc|fortnite|warzone|minecraft|psychic|law of attraction|shamanic)\b/i;

const UK_RAP = /\b(bugzy malone|bugzy|stormzy|skepta|wiley|dizzee|jme|j hus|central cee|aj tracey|headie one|headie|nines|giggs|kano|ghetts|aitch|digga d|potter payper|meekz|knucks|little simz|d double e|d double|lady leshurr|ms banks)\b/i;

export function isMusicTitle(title) {
  return !NOT_MUSIC.test(String(title || ""));
}

export function classifyTrack(title, artist, playlistTitle) {
  const blob = [title, artist, playlistTitle].filter(Boolean).join(" ");
  const text = blob.toLowerCase();
  if (!isMusicTitle(title)) return { music: false, shelf: "", genre: "", reason: "not a music title" };
  if (/bassline|speed garage|\b4x4\b/.test(text)) return { music: true, shelf: "speed-garage-bassline", genre: "uk-garage" };
  if (/tech[\s-]?house/.test(text)) return { music: true, shelf: "tech-house", genre: "tech-house" };
  if (/deep house/.test(text)) return { music: true, shelf: "deep-house-clubland", genre: "deep-house" };
  if (/clubland|90s club/.test(text)) return { music: true, shelf: "deep-house-clubland", genre: "clubland" };
  if (/\bhouse\b/.test(text)) return { music: true, shelf: "deep-house-clubland", genre: "house" };
  if (/dancehall|bashment|lady saw/.test(text)) return { music: true, shelf: "dancehall", genre: "dancehall" };
  if (/\breggae\b|\bragga\b/.test(text)) return { music: true, shelf: "dancehall", genre: "reggae" };
  if (/\bgrime\b/.test(text) || /\b(bugzy|skepta|wiley|dizzee|jme|d double|ghetts)\b/.test(text)) return { music: true, shelf: "grime", genre: "grime" };
  if (/uk garage|2-step|two-step|2 step/.test(text)) return { music: true, shelf: "uk-garage", genre: "uk-garage" };
  if (/\bgarage\b/.test(text) && !/\bgame\b/.test(text)) return { music: true, shelf: "uk-garage", genre: "uk-garage" };
  if (/\br&b\b|\brnb\b|rhythm and blues/.test(text)) return { music: true, shelf: "rnb", genre: "rnb" };
  if (/drum\s*&\s*bass|drum and bass|\bdnb\b/.test(text)) return { music: true, shelf: "drum-and-bass", genre: "drum-and-bass" };
  if (/90s|199[0-9]|old school|oldschool|boom bap/.test(text)) return { music: true, shelf: "90s-hip-hop", genre: "hip-hop" };
  if (/uk rap/.test(text) || UK_RAP.test(text)) return { music: true, shelf: "uk-rap", genre: "hip-hop" };
  if (/\b(spice|busy signal|jah cure|shaggy|christopher martin|romain virgo|blaiz fayah|tribal kush|vybz kartel|popcaan)\b/.test(text)) return { music: true, shelf: "dancehall", genre: "dancehall" };
  if (/\b(morrisson|aj tracey|silky)\b/.test(text)) return { music: true, shelf: "uk-rap", genre: "hip-hop" };
  if (/\b(drake|50 cent|future|wiz khalifa|chris brown|kid ink|fetty wap|nicki minaj|lil durk)\b/.test(text)) return { music: true, shelf: "hip-hop", genre: "hip-hop" };
  if (/like a prayer/.test(text)) return { music: true, shelf: "pop", genre: "pop" };
  if (/\brap\b|hip[\s-]?hop|\bdrill\b/.test(text)) return { music: true, shelf: "hip-hop", genre: "hip-hop" };
  if (/\brock\b/.test(text)) return { music: true, shelf: "rock", genre: "rock" };
  if (/\bpop\b/.test(text)) return { music: true, shelf: "pop", genre: "pop" };
  if (/\b(remix|edm|dance)\b/.test(text)) return { music: true, shelf: "electronic", genre: "electronic" };
  const playlist = String(playlistTitle || "").toLowerCase();
  if (/wind and grinde/.test(playlist)) return { music: true, shelf: "dancehall", genre: "dancehall" };
  if (/hop to the hippy|my game music|^music$/.test(playlist)) return { music: true, shelf: "hip-hop", genre: "hip-hop" };
  return { music: true, shelf: "everything-else", genre: "everything-else" };
}

export function shuffle(list, random) {
  const rng = typeof random === "function" ? random : Math.random;
  const next = list.slice();
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const hold = next[i];
    next[i] = next[j];
    next[j] = hold;
  }
  return next;
}

export function buildLikedMix(tracks) {
  const seen = new Set();
  const mix = [];
  for (const track of tracks || []) {
    const id = track && String(track.id || "");
    if (!/^[A-Za-z0-9_-]{11}$/.test(id) || seen.has(id)) continue;
    if (track.embed !== true) continue;
    seen.add(id);
    mix.push(track);
  }
  return mix;
}

export const EQ_BANDS = [60, 150, 400, 1000, 2500, 6000, 12000];

export const EQ_PRESETS = {
  flat: [0, 0, 0, 0, 0, 0, 0],
  "bass-boost": [6, 4, 2, 0, 0, 0, 1],
  garage: [4, 2, -1, 1, 3, 2, 1],
  vocal: [-2, -1, 2, 4, 3, 1, 0]
};

export function clampGain(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-12, Math.min(12, Math.round(n)));
}

export function presetGains(name) {
  const row = EQ_PRESETS[name] || EQ_PRESETS.flat;
  return row.map(clampGain);
}
