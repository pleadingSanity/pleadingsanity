import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=(p)=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('canonical exact10 radio, no autoplay',()=>{
 const d=JSON.parse(read('music/tracks.json'));
 assert.equal(d.autoplay,false); assert.equal(d.playlist,'PLTI8R-dR6unI');
 assert.deepEqual(d.tracks.map(t=>t.youtube),['wtza9X-0PxA','lKyK6gP_HKY','q0JStFsPCzI','3txZG1V9Ta4','7rMibToyoIc','SgAYE0mNNU8','3tUvPcjQIow','sRkLZv69FTE','INObgFBHlL0','PCq1YpUJAvY']);
});
test('anthem, brain logo, validator mirror, crisis exact',()=>{
 for(const f of ['index.html','music/index.html']){const s=read(f);assert.match(s,/ps-anthem-title/);for(const n of ['999','116 123','85258','111','0800 1111','0808 2000 247'])assert.ok(s.includes(n),f+' '+n);}
 assert.match(read('index.html'),/brain-logo-choose-peace-256\.webp/);
 assert.equal(JSON.parse(read('.htmlvalidate.json')).rules['no-inline-style'],'off');
 assert.match(read('music/breaking-free.html'),/3txZG1V9Ta4/);
});
