import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const music = readFileSync(new URL('../music/index.html', import.meta.url), 'utf8');
const fn = readFileSync(new URL('../netlify/functions/song-votes.mts', import.meta.url), 'utf8');
const tracks = JSON.parse(readFileSync(new URL('../music/tracks.json', import.meta.url), 'utf8'));
test('vote-next: published Suno plays on site, vote/like/share, no autoplay', () => {
  assert.match(music, /id="vote-next"/);
  assert.match(music, /Vote what goes live on YouTube next/);
  for (const id of ['e113afa4-275f-49d2-b0b3-921dfba59ab1','a64fe856-38bb-4834-94f4-78f096dc7441','d0d2c8d5-7dee-4308-b399-564e54ac6fcb','44d5da73-2115-45aa-8f70-c0fc7876333e','25671172-5af8-4b5e-bb92-35e678cb92df','48bc8681-cb8a-4aca-882b-7b939becf619'])
    assert.ok(music.includes('https://suno.com/embed/' + id), id);
  assert.match(music, /\/api\/song-votes/);
  assert.doesNotMatch(music, /<iframe[^>]+suno\.com\/embed/); // click-to-load only
  assert.equal(tracks.vote_next.songs.length, 6);
});
test('vote api: allowlist, dedupe, blobs', () => {
  assert.match(fn, /getStore\("song-votes"\)/);
  assert.match(fn, /Already counted/);
  assert.match(fn, /queens-cry-too-remix/);
});
test('crisis exact small bottom', () => {
  for (const n of ['999','116 123','85258','111','0800 1111','0808 2000 247']) assert.ok(music.includes(n), n);
});
