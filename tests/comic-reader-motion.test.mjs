import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { getComicReaderMotion as get } from '../src/data/comic-reader-motion.mjs';
const read = p => readFileSync(new URL('../' + p, import.meta.url));
const revision = 'ixiv-continuity-4e12f1604711';
const expected = [24, 88, 107, 138, 140];
const pages = Array.from({ length: 512 }, (_, i) => i + 1);
assert.deepEqual(pages.filter(p => get('ixiv',revision,p)), expected);
assert.deepEqual(pages.filter(p => get('g',revision,p)), []);
assert.deepEqual(pages.filter(p => get('ixiv','new-unmapped-revision',p)), []);
assert.equal(get('ixiv',revision,'24'),undefined);
const hashes = {
  24: '3e3f15554718cd471d63f7231d3eb972134cf700277d06d680b4d73880279f7b',
  88: '523fbed83246700b253e6fa3d23f507fe799a2cf6d77298f8a09a7d545e6a93b',
};
for (const [p,h] of Object.entries(hashes)) {
  const clip = get('ixiv',revision,Number(p));
  assert.equal(createHash('sha256').update(read('public/techops-comic/' + clip.file)).digest('hex'), h);
}
const reader = read('src/pages/LatestComicReader.tsx').toString();
assert.match(reader, /failure!==key && pageMotion/);
assert.ok(reader.indexOf('className="comic-page-image"') < reader.indexOf('clip={pageMotion}'));
const component = read('src/components/ComicReaderMotion.tsx').toString();
assert.match(component, /playsInline preload="none"/);
assert.doesNotMatch(component, /<video[^>]+\b(src=|autoPlay|loop\b)/);
assert.match(component, /player\.removeAttribute\('src'\)/);
assert.match(component, /still read the original page/);
console.log('PASS: 512-page exact-edition allowlist; excluded pages and other revisions; both supplied media digests; original image and opt-in/fallback source contracts.');
