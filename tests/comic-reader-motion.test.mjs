import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {getComicReaderMotion as get,motionCandidates,validPlacement} from '../src/data/comic-reader-motion.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const revision='ixiv-continuity-4e12f1604711';
assert.deepEqual(Object.keys(motionCandidates).map(Number),[24,88,107,138,140]);
for(const page of Array.from({length:512},(_,i)=>i+1)){
  assert.equal(get('ixiv',revision,page),undefined,'unreviewed artwork stays static');
  assert.equal(get('g',revision,page),undefined);
  assert.equal(get('ixiv','other',page),undefined);
}
const sample={rect:[100,200,850,512],sourceSize:[850,512],pageSize:[1800,2700],protectedRects:[[120,220,100,80]],evidence:'synthetic unit fixture only'};
assert.equal(validPlacement(sample),true);
for(const invalid of [{rect:[-1,0,850,512]},{rect:[0,0,800,512]},{protectedRects:[[1799,0,2,2]]},{evidence:''},{sourceSize:[0,512]}])assert.equal(validPlacement({...sample,...invalid}),false);
for(const [p,h] of Object.entries({24:'3e3f15554718cd471d63f7231d3eb972134cf700277d06d680b4d73880279f7b',88:'523fbed83246700b253e6fa3d23f507fe799a2cf6d77298f8a09a7d545e6a93b'})){
  assert.equal(createHash('sha256').update(read('public/techops-comic/'+motionCandidates[p].file)).digest('hex'),h);
}
const reader=read('src/pages/LatestComicReader.tsx').toString();
assert.ok(reader.indexOf('className="comic-page-image"')<reader.indexOf('clip={pageMotion}'));
assert.ok(reader.indexOf('clip={pageMotion}')<reader.indexOf('className="comic-hotspot"'));
assert.match(reader,/loadedArt===artKey/);
const component=read('src/components/ComicReaderMotion.tsx').toString();
assert.match(component,/muted playsInline autoPlay/);
assert.doesNotMatch(component,/<button|useKMusic|\bcontrols\b/);
assert.match(component,/ready&&visible\?1:0/);
assert.match(component,/IntersectionObserver/);
assert.match(component,/protectedRects/);
console.log('PASS: candidate allowlist, fail-closed review gate, geometry validation, asset digests and in-panel autoplay source contract.');
