import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const h=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const seg=h.slice(h.indexOf('ps-intro-top'),h.indexOf('<div class="hero">'));
test('order logo playlist combined before hero',()=>{const a=seg.indexOf('ps-logo-round'),b=seg.indexOf('PLMlGy7VeVNek'),c=seg.indexOf('ps-combined-intro');assert.ok(a>=0&&a<b&&b<c)});
test('one combined live exact urls no autoplay preload none',()=>{assert.equal((h.match(/id="ps-combined-intro"/g)||[]).length,1);assert.match(seg,/data-combined-episode="live"/);assert.match(seg,/ep-6ec7ccc6-5668-42e1-9473-018b45120ccb\.mp3/);assert.match(seg,/ep-e3616421-05d7-4fe3-a111-29ae70b0c200\.mp3/);assert.match(seg,/ep-54096f5b-88d8-4367-b7e7-29b9963625e2\.mp3/);assert.match(seg,/podcasts\/feed\/409394985591332/);assert.doesNotMatch(seg,/autoplay/i);assert.equal((seg.match(/preload="none"/g)||[]).length,3)});
test('promise bobby thumbnail alt',()=>{assert.match(seg,/Bobby is most active and first in line/);assert.match(seg,/No amount or date guaranteed/);assert.match(seg,/thumbnail-start-here-pal-2048x1152\.webp/);assert.match(seg,/no faces/)});
test('crisis exact footer',()=>{for(const s of ['999','116 123','85258','NHS <a href="tel:111">111</a>','0800 1111','0808 2000 247'])assert.ok(h.includes(s),s)});
