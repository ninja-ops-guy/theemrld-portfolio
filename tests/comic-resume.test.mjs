import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Use native type stripping when available (offline Node 24); keep Node 20 CI's
// existing TypeScript transpilation path. Both helpers are dependency-free.
async function loadHelper(name) {
  const url = new URL(`../src/lib/${name}.ts`, import.meta.url);
  if (process.features.typescript) return import(url.href);
  const ts = (await import('typescript')).default;
  const { outputText } = ts.transpileModule(readFileSync(url, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}
const { readComicBookmark, comicResumeTarget } = await loadHelper('comicBookmarks');
const { APPROVED_COMBINED_COMIC_RELEASES, getComicReleaseEligibility, retiredComicLink, getComicVolumeShelf, isPublicComicScene, shouldPlayComicVolumeOpening, VOLUME_XIII_OPENING_PAGE } = await loadHelper('comicReleaseEligibility');
const book = { id: 'ixiv', revision: 'current', pageCount: 552 };
const storage = values => ({ getItem: key => values[key] ?? null });
const key = revision => `techops-hero:ixiv:${revision}:page`;
const migration = { ixiv: { fromRevision: 'old', toRevision: 'current', pages: { 12: 17 }, legacy: [{ fromRevision: 'older', pages: { 8: 15 } }] } };

test('resume preserves the current edition and exact loaded page', () => {
  assert.deepEqual(comicResumeTarget(book, migration, storage({ [key('current')]: '552' })), { page: 552, href: '/comic?edition=ixiv&page=552' });
});
test('current bookmark takes precedence over mapped historical pages', () => {
  assert.equal(readComicBookmark(book, migration, storage({ [key('current')]: '20', [key('old')]: '12' })), 20);
});
test('editorially mapped old and legacy revisions resume correctly', () => {
  assert.equal(readComicBookmark(book, migration, storage({ [key('old')]: '12' })), 17);
  assert.equal(readComicBookmark(book, migration, storage({ [key('older')]: '8' })), 15);
});
test('missing, malformed, fractional and out-of-range values have no resume link', () => {
  for (const value of [null, '', '0', '-1', '553', '1.5', 'NaN', '{}', 'toString', 'Infinity']) {
    assert.equal(comicResumeTarget(book, migration, storage({ [key('current')]: value })), null);
  }
});
test('unmapped revisions and other editions cannot transfer page numbers', () => {
  assert.equal(readComicBookmark(book, {}, storage({ [key('old')]: '12', 'techops-hero:g:current:page': '30' })), 0);
  assert.equal(readComicBookmark(book, { ixiv: { ...migration.ixiv, toRevision: 'future' } }, storage({ [key('old')]: '12' })), 0);
});
test('invalid map entries and inherited property names are ignored', () => {
  const bad = { ixiv: { ...migration.ixiv, pages: { 12: 553 } } };
  assert.equal(readComicBookmark(book, bad, storage({ [key('old')]: '12' })), 0);
  assert.equal(readComicBookmark(book, migration, storage({ [key('old')]: 'toString' })), 0);
});
test('blocked storage safely falls back to the library', () => {
  assert.equal(comicResumeTarget(book, migration, { getItem() { throw new Error('blocked'); } }), null);
});
test('current manifest migrations produce bounded links for every mapped bookmark', () => {
  const books = JSON.parse(readFileSync(new URL('../src/data/comic-current-editions.json', import.meta.url))).books;
  const maps = JSON.parse(readFileSync(new URL('../src/data/comic-bookmark-migrations.json', import.meta.url)));
  let checked = 0;
  for (const [id, map] of Object.entries(maps)) {
    const current = books[id];
    if (!current || map.toRevision !== current.revision) continue;
    for (const prior of [map, ...(map.legacy ?? [])]) {
      for (const [oldPage, newPage] of Object.entries(prior.pages)) {
        const target = comicResumeTarget(current, maps, storage({ [`techops-hero:${id}:${prior.fromRevision}:page`]: oldPage }));
        assert.equal(target?.page, newPage);
        assert.ok(target.page >= 1 && target.page <= current.pageCount);
        checked++;
      }
    }
  }
  assert.ok(checked > 0);
});

// An independent snapshot of the owner-approved set: any addition requires an
// intentional update to this test as well as the shared eligibility module.
const approved = [
  'ixiv-9b2f94974027',
  'ixiv-opening-a0f2b1be2cf4',
  'ixiv-chapter-one-3d5b57a3fa4b',
  'ixiv-chapter-clarity-61a1d4c397a2',
  'ixiv-chapter-clarity-61a1d4c397a2-recovery',
];
const manifest = JSON.parse(readFileSync(new URL('../src/data/comic-current-editions.json', import.meta.url))).books;
const maps = JSON.parse(readFileSync(new URL('../src/data/comic-bookmark-migrations.json', import.meta.url)));
const selectResume = (books, values) => {
  const id = getComicReleaseEligibility(books).defaultEdition;
  return id ? comicResumeTarget(books[id], maps, storage(values)) : null;
};
const savedKey = (edition, revision) => `techops-hero:${edition}:${revision}:page`;

test('shared approval list exactly matches the owner-approved snapshot', () => {
  assert.deepEqual(APPROVED_COMBINED_COMIC_RELEASES, approved);
  assert.ok(Object.isFrozen(APPROVED_COMBINED_COMIC_RELEASES));
});

test('each approved combined release keeps the reader order and terminal default', () => {
  for (const publisherRelease of approved) {
    const books = { ...manifest, ixiv: { ...manifest.ixiv, publisherRelease } };
    const eligibility = getComicReleaseEligibility(books);
    assert.deepEqual(eligibility, { editionOrder: ['ixiv'], defaultEdition: 'ixiv' }, publisherRelease);
  }
});

test('missing or non-exact combined registrations fail closed rather than expose legacy editions', () => {
  const { ixiv, ...legacy } = manifest;
  for (const publisherRelease of [undefined, null, '', 'ixiv-next-unapproved',
    ...approved.flatMap(id => [id.toUpperCase(), `${id}-draft`, ` ${id}`])]) {
    assert.deepEqual(getComicReleaseEligibility({ ...legacy, ixiv: { ...ixiv, publisherRelease } }),
      { editionOrder: [], defaultEdition: null });
  }
  assert.deepEqual(getComicReleaseEligibility(legacy), { editionOrder: [], defaultEdition: null });
});

test('unknown, retired and unpublished edition ids never enter the public order', () => {
  const extra = { ...manifest.ixiv, publisherRelease: approved[4] };
  const books = { ...manifest, chorus: extra, 'good-dogs': extra, f: extra, xiii: extra };
  assert.deepEqual(getComicReleaseEligibility(books).editionOrder, ['ixiv']);
  assert.deepEqual(getComicReleaseEligibility({ ...books, ixiv: undefined }).editionOrder, []);
});

test('actual approved manifest selects the current edition and exact saved page', () => {
  const { ixiv, g } = manifest;
  assert.equal(getComicReleaseEligibility(manifest).defaultEdition, 'ixiv');
  const values = { [savedKey('ixiv', ixiv.revision)]: '42', [savedKey('g', g.revision)]: '12' };
  assert.deepEqual(selectResume(manifest, values), { page: 42, href: '/comic?edition=ixiv&page=42' });
  assert.equal(selectResume(manifest, { [savedKey('g', g.revision)]: '12' }), null);
});

test('actual primary and legacy migration maps resume only after edition selection', () => {
  const migration = maps.ixiv;
  for (const source of [migration, ...migration.legacy]) {
    const [oldPage, newPage] = Object.entries(source.pages)[0];
    const values = { [savedKey('ixiv', source.fromRevision)]: oldPage };
    assert.deepEqual(selectResume(manifest, values), { page: newPage, href: `/comic?edition=ixiv&page=${newPage}` });
  }
});

test('legacy or unpublished bookmarks cannot reopen a retired book', () => {
  const { ixiv, g } = manifest;
  const books = { ...manifest, ixiv: { ...ixiv, publisherRelease: 'ixiv-next-unapproved' } };
  const values = { [savedKey('ixiv', ixiv.revision)]: '42', [savedKey('g', g.revision)]: '17', [savedKey('chorus', 'draft')]: '5' };
  assert.equal(selectResume(books, values), null);
});

test('late direct links remain intact, and unmapped old links go to the current shelf', () => {
  for (const raw of ['', 'edition=ixiv&page=552', 'edition=ixiv&page=514&from=world']) {
    assert.equal(retiredComicLink(new URLSearchParams(raw), 'ixiv'), null);
  }
  for (const raw of ['edition=g&page=34','edition=xiii-r&page=29','edition=xiv&page=133','edition=chorus&page=5','edition=xv&page=1','page=34']) {
    const shelf = retiredComicLink(new URLSearchParams(raw+'&from=world'), 'ixiv');
    assert.equal(shelf.toString(), 'retired=1&from=world');
  }
});

test('latest-only shelf shows source-pinned volume starts and named interlude without production markers', () => {
  const { ixiv } = manifest;
  const shelf = getComicVolumeShelf(ixiv.sections);
  assert.deepEqual(shelf.map(e=>e.start), [5,96,131,186,209,219,264,277,290,303,316,334,347,363,415]);
  assert.deepEqual(shelf.map(e=>e.label), ['Volume I','Volume II','Interlude','Volume III','Volume IV','Volume V','Volume VI','Volume VII','Volume VIII','Volume IX','Volume X','Volume XI','Volume XII','Volume XIII','Volume XIV']);
  assert.equal(shelf[2].title, 'Iona’s Revenge');
  const registered = JSON.parse(readFileSync(new URL(`../publishing/releases/${ixiv.publisherRelease}.json`, import.meta.url)));
  for (const entry of shelf) {
    const file = String(entry.start).padStart(3, '0') + '.webp';
    const indexed = registered.images.find(image => image.path.endsWith('/' + file));
    assert.match(indexed.sha256, /^[a-f0-9]{64}$/);
    assert.ok(indexed.bytes > 0 && indexed.width > 0 && indexed.height > 0);
  }

  assert.equal(ixiv.pageCount, 552);
  assert.ok(ixiv.scenes.some(scene=>!isPublicComicScene(scene.title)));
  assert.ok(ixiv.scenes.some(scene=>scene.page===552 && scene.title==='To be continued' && isPublicComicScene(scene.title)));
});

test('route and terminal share approval while the reader renders only the admitted collection', () => {
  const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const terminal = read('sections/KTerminal.tsx'), reader = read('pages/LatestComicReader.tsx'), route = read('pages/TechOpsComic.tsx');
  for (const source of [terminal, reader, route]) for (const release of approved) assert.ok(!source.includes(release), release);
  assert.ok(terminal.includes('getComicReleaseEligibility(comicSource.books)'));
  assert.ok(route.includes('getComicReleaseEligibility(source.books)'));
  assert.ok(route.includes('source.books[defaultEdition]'));
  assert.ok(!reader.includes('Choose book'));
  assert.ok(!reader.includes('Continue with'));
  assert.ok(!reader.includes('item.pdfUrl'));
  assert.ok(reader.includes('volumes.map'));
  assert.ok(reader.includes('book.pdfUrl'));
  assert.ok(reader.includes("page===book.pageCount"));
  assert.ok(reader.includes('role="status"'));
});

test('approved XIII opener requires current-edition intent, never a direct or saved page entry', () => {
  assert.equal(VOLUME_XIII_OPENING_PAGE, 363);
  assert.equal(shouldPlayComicVolumeOpening('ixiv', 363, true, false, false), true);
  for (const args of [
    ['ixiv', 363, false, false, false], // direct, resume, pagination, scene and volume select
    ['ixiv', 363, true, true, false],   // retired link
    ['ixiv', 363, true, false, true],   // reduced motion
    ['ixiv', 364, true, false, false],  // later page
    ['ixiv', 552, true, false, false],  // final page
    ['g', 363, true, false, false],     // not the approved collection
    ['xiii-r', 1, true, false, false],  // archived edition
  ]) assert.equal(shouldPlayComicVolumeOpening(...args), false, args.join('/'));
  const reader = readFileSync(new URL('../src/pages/LatestComicReader.tsx', import.meta.url), 'utf8');
  assert.match(reader, /volume-xiii-opening\.mp4/);
  assert.match(reader, /autoPlay muted playsInline controls/);
  assert.match(reader, /onEnded=\{closeIntro\}/);
  assert.match(reader, /onError=\{closeIntro\}/);
  assert.match(reader, /onCancel=\{closeIntro\}/);
  assert.match(reader, /page=\{failure===key \|\| showVolumeOpening \? 0 : page\}/);
  assert.equal((reader.match(/go\(volume\.start, true\)/g) || []).length, 1);
});

// The 577-page migration has a separate physical-device release gate. Even a
// stale approved release ID cannot admit an incorrect page count.
test('approved publisher ids admit exactly 552 pages', () => {
  for (const publisherRelease of approved) {
    for (const pageCount of [552, 577, 510, 0, undefined, null, '552', 551, 553]) {
      const books = { ...manifest, ixiv: { ...manifest.ixiv, publisherRelease, pageCount } };
      assert.deepEqual(getComicReleaseEligibility(books), { editionOrder: pageCount === 552 ? ['ixiv'] : [], defaultEdition: pageCount === 552 ? 'ixiv' : null });
    }
  }
});
