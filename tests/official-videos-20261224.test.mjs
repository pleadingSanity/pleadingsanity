import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const ids = ['7Byq4O9AyO4','eeQl39Ejsh8','9z_YEmT3gXg','6KR4mDlQ7fk','eqN6SioVxkM','HjeJ2xi02o0','9ljpyk_GP3A','MJao8-h_1HE','lOVR85aviQ4','xqrke-s7Bi4','frdUKfLbqTE','g0tuIXsQfzk','ENWSR5Hniis','JZuwlL2RiaA','ZyNJg77jzfw','Ar2U3cRguZI','KX-blrhDRo4','CkyJ1nqWWQ8','ymF5AnLs73I','gLpSl9hOy20','Jj0EP_ox3OM','lxkcWEqGLYs','z6z7RbWJjNM'];
test('twenty-three official videos have thumbs and links, no autoplay', () => {
  const data = JSON.parse(read('data/official-videos.json'));
  assert.deepEqual(data.videos.map(v => v.youtube), ids);
  for (const file of ['music/index.html','index.html','videos.html']) {
    const html = read(file);
    assert.match(html, /id="official-videos"/);
    for (const id of ids) {
      assert.ok(html.includes('https://youtu.be/' + id), file + ' ' + id);
      assert.ok(html.includes('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'), file + ' thumb ' + id);
    }
    const block = html.split('id="official-videos"')[1].slice(0, 24000);
    assert.doesNotMatch(block, /autoplay=1/);
  }
});
test('games hub does not pull remote NASA photos and uses root links', () => {
  const html = read('games.html');
  assert.ok(!html.includes('images-assets.nasa.gov'));
  assert.ok(html.includes('/assets/images/buff-20261222/cosmic-sanctuary.svg'));
  assert.ok(!html.includes('href="journal-vault.html"'));
  assert.ok(html.includes('href="/journal-vault.html"'));
  assert.match(html, /prefers-reduced-motion/);
});
