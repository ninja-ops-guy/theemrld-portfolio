import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadSideStories } from '../scripts/verify-side-story-media.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const sha = value => createHash('sha256').update(value).digest('hex');
const read = relative => JSON.parse(readFileSync(join(repo, relative), 'utf8'));
const story = read('src/data/comic-side-stories.json').find(entry => entry.id === 'good-dogs');

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'comic-publication-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (name, data) => {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  };
  const catalogue = entries => put('src/data/comic-side-stories.json', JSON.stringify(entries));
  return { root, put, catalogue };
}

test('held Good Dogs has an independent 35-page index and pinned proof', () => {
  const { books } = read('src/data/comic-current-editions.json');
  assert.equal(story.publication, 'held');
  assert.equal(books[story.id], undefined);
  assert.equal(read('src/data/comic-bookmark-migrations.json')[story.id], undefined);
  assert.equal(story.pageTitles.length, 35);
  assert.equal(new Set(story.pageTitles).size, 35);
  assert.match(story.descriptionsSha256, /^[0-9a-f]{64}$/);
  const manifest = readFileSync(join(repo, 'publishing/side-stories/good-dogs.sha256'));
  assert.equal(sha(manifest), story.mediaManifestSha256);
  assert.deepEqual(manifest.toString().trimEnd().split('\n').map(line => line.substring(66)),
    [...story.pageTitles.map((_, i) => String(i + 1).padStart(3, '0') + '.webp'), story.pdf]);
});

test('ordinary mode excludes all held records and bytes even with a damaged local overlay', t => {
  const { root, put, catalogue } = fixture(t);
  catalogue([story]);
  put('.private-comic-preview/' + story.directory + '001.webp', 'test data');
  const loaded = loadSideStories(root);
  assert.deepEqual(loaded.stories, []);
  assert.equal(loaded.privateAssets.size, 0);
  assert.throws(() => loadSideStories(root, true), /ENOENT/);
  put('public/' + story.directory + '001.webp', 'test data');
  assert.throws(() => loadSideStories(root), /out of public/);
});

test('published entries are verified in both modes and a missing publication decision fails closed', t => {
  const { root, put, catalogue } = fixture(t);
  const item = { id: 'sample', directory: 'comics/sample/v1/', label: 'Sample', pageTitles: ['One'], pdf: 'sample.pdf' };
  const dir = 'public/' + item.directory;
  put(dir + '001.webp', 'page');
  put(dir + 'sample.pdf', 'pdf');
  put(dir + 'SHA256SUMS', sha('page') + '  001.webp\n' + sha('pdf') + '  sample.pdf\n');
  for (const publication of [undefined, '', null, 'typo']) {
    catalogue([{ ...item, publication }]);
    assert.throws(() => loadSideStories(root), /Unknown publication state/);
  }
  catalogue([{ ...item, publication: 'published' }]);
  for (const preview of [false, true]) {
    const { stories, privateAssets } = loadSideStories(root, preview);
    assert.deepEqual(stories.map(entry => entry.id), ['sample']);
    assert.equal(privateAssets.size, 0);
  }
  put(dir + '001.webp', 'wrong');
  assert.throws(() => loadSideStories(root), /checksum mismatch/);
});

test('private opt-in verifies every page, PDF, exact ordered descriptions and the manifest pin', t => {
  const { root, put, catalogue } = fixture(t);
  const textPath = '.private-comic-preview/sample-page-descriptions.json';
  const texts = JSON.stringify([{ page: 1, title: 'One', description: 'Synthetic sample.' }]);
  const manifest = sha('page') + '  001.webp\n' + sha('pdf') + '  review.pdf\n';
  const entry = { id: 'sample', label: 'Sample', publication: 'held', directory: 'comics/sample/v1/', pdf: 'review.pdf', pageTitles: ['One'],
    descriptionsSha256: sha(texts), mediaManifestSha256: sha(manifest) };
  const pin = 'publishing/side-stories/sample.sha256';
  const folder = '.private-comic-preview/' + entry.directory;
  catalogue([entry]);
  put(pin, manifest);
  put(folder + '001.webp', 'page');
  assert.throws(() => loadSideStories(root, true), /ENOENT/);
  put(folder + 'review.pdf', 'pdf');
  put(textPath, texts);
  const result = loadSideStories(root, true);
  assert.deepEqual(result.stories[0].pageDescriptions, ['Synthetic sample.']);
  assert.deepEqual([...result.privateAssets.keys()], [entry.directory + '001.webp', entry.directory + 'review.pdf']);
  put(folder + 'review.pdf', 'bad');
  assert.throws(() => loadSideStories(root, true), /checksum mismatch/);
  put(folder + 'review.pdf', 'pdf');
  put(pin, manifest.replace(sha('pdf'), sha('bad')));
  assert.throws(() => loadSideStories(root, true), /checksum mismatch/);
  put(pin, manifest);
  put(textPath, '[]');
  assert.throws(() => loadSideStories(root, true), /checksum mismatch/);
  catalogue([{ ...entry, descriptionsSha256: sha('[]') }]);
  assert.throws(() => loadSideStories(root, true), /Invalid side-story page descriptions/);
  put('src/data/sample-page-descriptions.json', texts);
  assert.throws(() => loadSideStories(root), /out of src\/data/);
});
