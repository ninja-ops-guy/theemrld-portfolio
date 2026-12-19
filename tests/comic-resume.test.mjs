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
const { APPROVED_COMBINED_COMIC_RELEASES, getComicReleaseEligibility, getNextComicEdition } = await loadHelper('comicReleaseEligibility');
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
const selectResume = (books, values) =>
  comicResumeTarget(books[getComicReleaseEligibility(books).defaultEdition], maps, storage(values));
const savedKey = (edition, revision) => `techops-hero:${edition}:${revision}:page`;

test('shared approval list exactly matches the owner-approved snapshot', () => {
  assert.deepEqual(APPROVED_COMBINED_COMIC_RELEASES, approved);
  assert.ok(Object.isFrozen(APPROVED_COMBINED_COMIC_RELEASES));
});

test('each approved combined release keeps the reader order and terminal default', () => {
  for (const publisherRelease of approved) {
    const books = { ...manifest, ixiv: { ...manifest.ixiv, publisherRelease } };
    const eligibility = getComicReleaseEligibility(books);
    assert.deepEqual(eligibility, { editionOrder: ['ixiv', 'g', 'xiii-r', 'xiv'], defaultEdition: 'ixiv' }, publisherRelease);
  }
});

test('missing or non-exact combined registrations keep the legacy public editions only', () => {
  const { ixiv, ...legacy } = manifest;
  for (const publisherRelease of [undefined, null, '', 'ixiv-next-unapproved',
    ...approved.flatMap(id => [id.toUpperCase(), `${id}-draft`, ` ${id}`])]) {
    assert.deepEqual(getComicReleaseEligibility({ ...legacy, ixiv: { ...ixiv, publisherRelease } }),
      { editionOrder: ['g', 'xiii-r', 'xiv'], defaultEdition: 'g' });
  }
  assert.deepEqual(getComicReleaseEligibility(legacy), { editionOrder: ['g', 'xiii-r', 'xiv'], defaultEdition: 'g' });
});

test('unknown, retired and unpublished edition ids never enter the public order', () => {
  const extra = { ...manifest.ixiv, publisherRelease: approved[4] };
  const books = { ...manifest, chorus: extra, 'good-dogs': extra, f: extra, xiii: extra };
  assert.deepEqual(getComicReleaseEligibility(books).editionOrder, ['ixiv', 'g', 'xiii-r', 'xiv']);
  assert.deepEqual(getComicReleaseEligibility({ ...books, ixiv: undefined }).editionOrder, ['g', 'xiii-r', 'xiv']);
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

test('unpublished combined bookmarks and migrations cannot override approved G fallback', () => {
  const { ixiv, g } = manifest;
  const books = { ...manifest, ixiv: { ...ixiv, publisherRelease: 'ixiv-next-unapproved' } };
  const [oldPage] = Object.entries(maps.ixiv.pages)[0];
  const values = {
    [savedKey('ixiv', ixiv.revision)]: '42',
    [savedKey('ixiv', maps.ixiv.fromRevision)]: oldPage,
    [savedKey('chorus', 'draft')]: '5',
  };
  assert.equal(selectResume(books, values), null);
  assert.deepEqual(selectResume(books, { ...values, [savedKey('g', g.revision)]: '17' }),
    { page: 17, href: '/comic?edition=g&page=17' });
  const [oldG, newG] = Object.entries(maps.g.pages)[0];
  assert.deepEqual(selectResume(books, { ...values, [savedKey('g', maps.g.fromRevision)]: oldG }),
    { page: newG, href: `/comic?edition=g&page=${newG}` });
});

test('end-of-edition continuation preserves legacy order without restarting IXIV', () => {
  for (const books of [manifest, { ...manifest, ixiv: undefined }]) {
    const { editionOrder } = getComicReleaseEligibility(books);
    assert.equal(getNextComicEdition(editionOrder, 'g'), 'xiii-r');
    assert.equal(getNextComicEdition(editionOrder, 'xiii-r'), 'xiv');
    for (const id of ['xiv', 'ixiv', 'chorus', 'unknown']) {
      assert.equal(getNextComicEdition(editionOrder, id), undefined, id);
    }
  }
});

test('terminal, reader and route all consume shared eligibility rather than local release lists', () => {
  const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const terminal = read('sections/KTerminal.tsx');
  const reader = read('pages/LatestComicReader.tsx');
  const route = read('pages/TechOpsComic.tsx');
  for (const source of [terminal, reader, route]) {
    assert.match(source, /import \{ getComicReleaseEligibility(?:, getNextComicEdition)? \} from '\.\.\/lib\/comicReleaseEligibility';/);
    for (const release of approved) assert.ok(!source.includes(release), release);
  }
  assert.match(terminal, /const \{ defaultEdition \} = getComicReleaseEligibility\(comicSource\.books\)/);
  assert.match(terminal, /const resumeBook = comicSource\.books\[defaultEdition\]/);
  assert.match(reader, /const \{ editionOrder, defaultEdition \} = getComicReleaseEligibility\(source\.books\)/);
  assert.match(reader, /editionOrder\.includes\(requested\) \? requested : defaultEdition/);
  assert.match(reader, /const next = getNextComicEdition\(editionOrder, id\)/);
  assert.doesNotMatch(reader, /\blegacyEditions\b/);
  assert.match(route, /const \{ editionOrder \} = getComicReleaseEligibility\(source\.books\)/);
  assert.match(route, /edition !== null && editionOrder\.includes\(edition\)/);
  // Unrecognized deep links must not transfer their page to a fallback edition.
  assert.match(route, /const query = new URLSearchParams\(\{ edition: destination \}\)/);
  assert.ok(!route.includes("query.set('page'"));
});
