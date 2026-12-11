// Music like / save / share + playlists + lyrics — regression tests.
// Static (read-only) checks over the shipped files, plus one runtime
// check of js/ps-lyrics.js under a stub DOM with fixture lyrics data.
// Run with: node --test tests/music-like-share-playlists.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const has = (p) => existsSync(new URL('../' + p, import.meta.url));

// ---------- P.S AI Playlist: 8 approved tracks, audio + covers exist ----------
test('P.S AI Playlist holds exactly the 8 approved tracks with real audio and covers', () => {
  const data = JSON.parse(read('data/ps-playlists.json'));
  const ai = data.playlists.find((p) => p.id === 'ps-ai');
  assert.ok(ai, 'ps-ai playlist missing');
  assert.equal(ai.tracks.length, 8, 'expected 8 P.S AI tracks');
  const titles = ai.tracks.map((t) => t.title);
  for (const want of ['Breaking Free (AI guide vocal demo)', 'Breaking Free (instrumental)', 'Yess, I Am Him', 'Lights Go Down (Her Version)', 'Still Standing', 'Keep It Moving', 'Feel the Rush', 'Nah, It\'s Me']) {
    assert.ok(titles.includes(want), 'missing track: ' + want);
  }
  for (const t of ai.tracks) {
    assert.equal(t.artist, 'Pleading Socially');
    assert.equal(t.approved, true, t.id + ' not approved');
    assert.match(t.src, /^\/assets\/audio\/ps-ai\/[\w.-]+\.mp3$/, t.id + ' bad src');
    assert.ok(has(t.src.slice(1)), t.id + ' audio file missing: ' + t.src);
    assert.ok(has(t.cover.slice(1)), t.id + ' cover missing: ' + t.cover);
    assert.ok(t.durationSeconds > 0, t.id + ' no duration');
  }
  // Liked songs are other artists' tracks: none of them may appear here.
  const liked = JSON.parse(read('data/liked-songs.json'));
  const likedIds = new Set(liked.tracks.map((t) => t.id));
  for (const t of ai.tracks) assert.ok(!likedIds.has(t.id), 'liked song leaked into P.S AI Playlist: ' + t.id);
});

// ---------- Crisis footer: every page carries all six numbers ----------
test('every page crisis footer carries all six numbers', () => {
  const pages = ['admin.html', 'ai-ecosystem.html', 'ai-family.html', 'ai-stories.html', 'ai-studio.html', 'blueprint.html', 'creations.html', 'funding.html', 'insane-solar.html', 'insights.html', 'kids.html', 'login.html', 'movement.html', 'my-room.html', 'onboarding.html', 'owner.html', 'platform.html', 'post.html', 'quote-wall.html', 'rap.html', 'reset-password.html', 'sanityhub.html', 'settings.html', 'shop.html', 'signup.html', 'tools.html', 'videos.html', 'wisdom.html', 'write.html', 'podcast/index.html', 'podcast/review.html', 'music/index.html'];
  const need = ['999', '116 123', '85258', '111', '0800 1111', '0808 2000 247'];
  for (const p of pages) {
    const html = read(p);
    const m = html.match(/<footer class="ps-crisis-footer"[^>]*>([\s\S]*?)<\/footer>/);
    assert.ok(m, p + ': no crisis footer');
    const clean = m[1].replace(/<[^>]+>/g, ' ');
    for (const n of need) assert.ok(clean.includes(n), p + ': crisis footer missing ' + n);
  }
});

// ---------- Music page copy: 17 genres, not 16 themes ----------
test('music page says 17 genres (the genre file has 17), never 16 themes', () => {
  const genres = JSON.parse(read('data/music-genres.json'));
  assert.equal(genres.genres.length, 17);
  const html = read('music/index.html');
  assert.ok(!html.includes('16 themes'), 'stale "16 themes" copy');
  assert.ok(html.includes('17 genres'), 'music page should say 17 genres');
});

// ---------- Share: P.S AI tracks share a working deep link ----------
test('P.S AI share links carry a per-track deep link the page handles', () => {
  const js = read('js/ps-playlists.js');
  assert.match(js, /#track-' \+ encodeURIComponent\(track\.id\)/, 'share URL has no #track-<id>');
  assert.match(js, /handleDeepLink/, 'no deep-link handler');
  assert.match(js, /Shared track: press Play to hear it\./, 'no deep-link notice');
});

// ---------- Like / Save / Share on every music surface ----------
test('liked songs rows are likeable, shareable and saveable', () => {
  const js = read('js/liked-songs.js');
  assert.match(js, /ps-track-heart/, 'liked songs: no heart (like)');
  assert.match(js, /shareRow/, 'liked songs: no share');
  assert.match(js, /data-ps-add-playlist/, 'liked songs: no add-to-playlist (save)');
  assert.match(js, /PSExternalTracks/, 'liked songs: no external-track registry for saving');
  assert.match(js, /never enter the P\.S AI/, 'liked songs: separation note missing');
});
test('Sanity\'s Songs rows are likeable, shareable and saveable', () => {
  const js = read('js/sanity-songs.js');
  assert.match(js, /PSReactions\.reactionButtons/, 'sanity songs: no like buttons');
  assert.match(js, /data-ps-share/, 'sanity songs: no share');
  assert.match(js, /data-ps-add-playlist/, 'sanity songs: no add-to-playlist (save)');
  assert.match(js, /sanity-songs\.html\?track=/, 'sanity songs: share link has no working ?track=');
  const html = read('sanity-songs.html');
  assert.ok(html.includes('/js/ps-reactions.js'), 'sanity songs page does not load ps-reactions.js');
  assert.ok(html.includes('/js/ps-user-playlists.js'), 'sanity songs page does not load ps-user-playlists.js');
});
test('radio rows are likeable, shareable and saveable', () => {
  const js = read('js/radio-player.js');
  assert.match(js, /rvGet\(t\.youtubeId\)/, 'radio: no like/dislike votes');
  assert.match(js, /data-ps-share/, 'radio: no share');
  assert.match(js, /data-ps-add-playlist/, 'radio: no save (add-to-playlist)');
  assert.match(js, /insane-radio\.html\?track=/, 'radio: share link has no working ?track=');
  const html = read('insane-radio.html');
  assert.ok(html.includes('/js/ps-user-playlists.js'), 'radio page does not load ps-user-playlists.js');
});
test('P.S AI track cards are likeable, shareable, saveable and have Lyrics', () => {
  const js = read('js/ps-playlists.js');
  assert.match(js, /PSReactions\.reactionButtons/, 'ps-ai cards: no like buttons');
  assert.match(js, /ps-track-share/, 'ps-ai cards: no share button');
  assert.match(js, /ps-track-addpl/, 'ps-ai cards: no add-to-playlist button');
  assert.match(js, /ps-track-lyrics/, 'ps-ai cards: no Lyrics button');
});

// ---------- User playlists: any site track can be saved, never into ps-ai ----------
test('My Playlists accept non-P.S tracks with metadata and keep them out of the P.S AI Playlist', () => {
  const js = read('js/ps-user-playlists.js');
  assert.match(js, /PSExternalTracks/, 'no external-track registry lookup');
  assert.match(js, /pl\.meta/, 'playlist doc stores no per-track metadata');
  assert.match(js, /Open on YouTube/, 'external tracks have no YouTube link in the list');
  assert.match(js, /savePlaylist/, 'no save-a-copy API for profile playlists');
  assert.match(js, /never enter the/, 'separation note missing');
  assert.ok(!js.includes('ps-ai'), 'user playlists must not hard-code ps-ai ids');
});
test('profile playlist view is likeable, shareable and saveable', () => {
  const js = read('js/ps-profile-playlist.js');
  assert.match(js, /reactionButtons\('playlist'/, 'profile playlist: no like');
  assert.match(js, /Share playlist/, 'profile playlist: no share');
  assert.match(js, /pleadingsanity\.co\.uk\/@/, 'profile playlist: share link is not the /@username page');
  assert.match(js, /Save a copy/, 'profile playlist: no save-a-copy');
  assert.match(js, /login\.html\?next=/, 'profile playlist: guests are not sent to sign in to save');
  for (const p of ['member.html', 'profile.html']) {
    assert.ok(read(p).includes('/js/ps-user-playlists.js'), p + ' does not load ps-user-playlists.js');
  }
  assert.ok(read('profile.html').includes('/js/ps-reactions.js'), 'profile.html does not load ps-reactions.js');
});

// ---------- Lyrics wiring ----------
test('lyrics panel is wired on the music page with a coming-soon fallback', () => {
  const html = read('music/index.html');
  assert.ok(html.includes('id="ps-lyrics"'), 'no lyrics panel on the music page');
  assert.ok(html.includes('/js/ps-lyrics.js'), 'music page does not load ps-lyrics.js');
  const js = read('js/ps-lyrics.js');
  assert.match(js, /\/data\/music-lyrics\.json/, 'lyrics module reads the wrong file');
  assert.match(js, /Lyrics coming soon/, 'no coming-soon fallback');
  assert.match(js, /keyFromSrc/, 'lyrics are not keyed by audio filename');
});

// ---------- Prints catalogue colour (repo test regression) ----------
test('prints catalogue allows light-blue (the live tic-tac-toe game)', () => {
  const ts = read('netlify/lib/prints.ts');
  assert.match(ts, /"light-blue"/, 'COLOURS has no light-blue');
});

// ---------- Runtime: lyrics module under a stub DOM ----------
function stubDom() {
  function makeEl(tag) {
    const n = {
      tagName: (tag || 'div').toUpperCase(), children: [], childNodes: [],
      style: {}, className: '', textContent: '', open: false,
      setAttribute() {}, getAttribute() { return ''; },
      appendChild(c) { this.children.push(c); this.childNodes.push(c); return c; },
      addEventListener() {}, querySelector() { return null; },
    };
    return n;
  }
  const els = {};
  const documentStub = {
    head: makeEl('head'),
    documentElement: makeEl('html'),
    getElementById(id) { return els[id] || null; },
    createElement(tag) { return makeEl(tag); },
    addEventListener() {},
    body: makeEl('body'),
  };
  return { documentStub, els, makeEl };
}
test('lyrics module shows real lyrics when present and coming-soon when null or missing', async () => {
  const code = read('js/ps-lyrics.js');
  const fixture = {
    tracks: {
      'ps-ai-03-still-standing': { title: 'Still Standing', artist: 'Pleading Socially', lyrics: [{ label: 'Verse 1', lines: ['Still here.', 'Still standing.'] }] },
      'ps-ai-01-yess-i-am-him': { title: 'Yess, I Am Him', artist: 'Pleading Socially', lyrics: null },
    },
  };
  const { documentStub, els, makeEl } = stubDom();
  const body = makeEl('div'); const track = makeEl('span'); const panel = makeEl('details');
  els['ps-lyrics-body'] = body; els['ps-lyrics-track'] = track; els['ps-lyrics'] = panel;
  const catalog = [
    { id: 'ps-ai-03', src: '/assets/audio/ps-ai/ps-ai-03-still-standing.mp3', title: 'Still Standing' },
    { id: 'ps-ai-01', src: '/assets/audio/ps-ai/ps-ai-01-yess-i-am-him.mp3', title: 'Yess, I Am Him' },
    { id: 'ps-ai-06', src: '/assets/audio/ps-ai/ps-ai-06-nah-its-me.mp3', title: 'Nah, It\'s Me' },
  ];
  const sandbox = {
    window: {}, document: documentStub,
    PSRadio: { catalog: () => catalog },
    fetch: async () => ({ ok: true, json: async () => fixture }),
    Promise, console,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  const lyrics = sandbox.PSLyrics;
  assert.ok(lyrics, 'window.PSLyrics not exposed');
  assert.equal(lyrics.keyFromSrc('/assets/audio/ps-ai/ps-ai-03-still-standing.mp3'), 'ps-ai-03-still-standing');
  assert.equal(lyrics.keyFromSrc('/assets/audio/ps-ai/breaking-free-instrumental.mp3'), 'breaking-free-instrumental');
  assert.equal(lyrics.keyFromSrc('not-a-file'), '');
  // Track with lyrics.
  lyrics.show('ps-ai-03', 'Still Standing');
  await new Promise((r) => setTimeout(r, 50));
  const shown = body.children.map((c) => (c.children || []).map((x) => x.textContent).join('|')).join(' / ');
  assert.ok(shown.includes('Still here.'), 'lyrics lines not rendered: ' + shown);
  assert.ok(shown.includes('Verse 1'), 'lyrics label not rendered');
  // Track with lyrics: null.
  lyrics.show('ps-ai-01', 'Yess, I Am Him');
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(body.children.some((c) => c.textContent === 'Lyrics coming soon.'), 'null lyrics did not show coming-soon');
  // Unknown track.
  lyrics.show('ps-ai-06', 'Nah, It\'s Me');
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(body.children.some((c) => c.textContent === 'Lyrics coming soon.'), 'missing lyrics did not show coming-soon');
});
test('lyrics module never breaks when the lyrics file is missing', async () => {
  const code = read('js/ps-lyrics.js');
  const { documentStub, els, makeEl } = stubDom();
  const body = makeEl('div');
  els['ps-lyrics-body'] = body; els['ps-lyrics-track'] = makeEl('span'); els['ps-lyrics'] = makeEl('details');
  const sandbox = {
    window: {}, document: documentStub,
    PSRadio: { catalog: () => [] },
    fetch: async () => ({ ok: false, json: async () => null }),
    Promise, console,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  sandbox.PSLyrics.show('ps-ai-03', 'Still Standing');
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(body.children.some((c) => c.textContent === 'Lyrics coming soon.'), 'missing file did not show coming-soon');
});
