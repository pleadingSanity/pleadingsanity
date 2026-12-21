import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=(p)=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('sanity ai radio all downloaded unique, Nick first, talking bottom, only Muse advert',()=>{
 const d=JSON.parse(read('music/tracks.json'));
 assert.equal(d.autoplay,false); assert.equal(d.playlist,'PLTI8R-dR6unI');
 assert.equal(d.tracks.length,24);
 assert.equal(new Set(d.tracks.map(t=>t.title.toLowerCase())).size,24);
 assert.equal(d.tracks[0].youtube,'PCq1YpUJAvY');
 assert.deepEqual(d.tracks.slice(-2).map(t=>t.section),['talking-with-beat','talking-with-beat']);
 assert.equal(d.advert.code,'7LJH7R'); assert.equal(d.advert.only_advert,true);
 assert.ok(!JSON.stringify(d).toLowerCase().includes('billion data'));
 for(const f of ['index.html','music/index.html']){const h=read(f);assert.match(h,/7LJH7R/);assert.match(h,/Sanity AI Radio/);}
});
test('anthem, brain logo, validator mirror, crisis exact',()=>{
 for(const f of ['index.html','music/index.html']){const s=read(f);assert.match(s,/ps-anthem-title/);for(const n of ['999','116 123','85258','111','0800 1111','0808 2000 247'])assert.ok(s.includes(n),f+' '+n);}
 assert.match(read('index.html'),/crying-brain-logo-clear-256\.webp/);
 assert.equal(JSON.parse(read('.htmlvalidate.json')).rules['no-inline-style'],'off');
 assert.match(read('music/breaking-free.html'),/3txZG1V9Ta4/);
});
