import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
// Exercise the production helper on the repository's Node 20 CI as well as Node 24.
const helper = readFileSync(new URL('../src/lib/comicBookmarks.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(helper, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
const { readComicBookmark, comicResumeTarget } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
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
