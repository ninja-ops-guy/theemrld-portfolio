import { readdir, readFile, writeFile, rm, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
export function isRetiredComicAsset(relative) {
  const name = relative.replaceAll('\\', '/');
  return /^(revision-f|volume-xiii)\//.test(name)
    || /^volume-v\/(?:\d+\.webp|.*\.pdf)$/i.test(name)
    || /^\d+\.webp$/i.test(name)
    || (/\.pdf$/i.test(name) && !/^(revision-g|volume-xiii-r|volume-xiv)\//.test(name));
}
async function filesUnder(root, relative = '') {
  const output = [];
  for (const item of await readdir(path.join(root, relative), { withFileTypes: true })) {
    const child = path.join(relative, item.name);
    if (item.isSymbolicLink()) throw new Error(`Unexpected symlink in publication: ${child}`);
    if (item.isDirectory()) output.push(...await filesUnder(root, child));
    else if (item.isFile()) output.push(child);
  }
  return output;
}
export async function retireEarlierComicAssets(distRoot) {
  const dist = path.resolve(distRoot);
  const comic = path.join(dist, 'techops-comic');
  if (!(await lstat(comic)).isDirectory()) throw new Error('Comic deployment directory is missing.');
  const removed = [];
  for (const file of await filesUnder(comic)) {
    if (!isRetiredComicAsset(file)) continue;
    const target = path.join(comic, file);
    const size = (await lstat(target)).size;
    await rm(target);
    removed.push({ path: `techops-comic/${file.replaceAll('\\', '/')}`, bytes: size });
  }
  for (const file of await filesUnder(comic)) {
    if (isRetiredComicAsset(file)) throw new Error(`Retired asset survived: ${file}`);
  }
  return removed;
}
export function validateBookPins(manifest, id) {
    const book = manifest.books[id];
    const mediaCommit = book.mediaCommit || manifest.mediaCommit;
    const releaseTag = book.releaseTag || manifest.releaseTag;
    if (!/^[a-f0-9]{40}$/.test(mediaCommit) || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,119}$/.test(releaseTag)) throw new Error(`Invalid media pin: ${id}`);
    if (book.pdfUrl !== `https://github.com/ninja-ops-guy/theemrld-portfolio/releases/download/${releaseTag}/${book.pdfFilename}`) throw new Error(`Unpinned PDF URL: ${id}`);
    if (book.imageBase !== `https://raw.githubusercontent.com/ninja-ops-guy/theemrld-portfolio/${mediaCommit}/${book.imagePath}`) throw new Error(`Unpinned image source: ${id}`);
    return { mediaCommit, releaseTag };
}
export async function finalizePublication(distRoot = path.join(ROOT, 'dist')) {
  const manifest = JSON.parse(await readFile(path.join(ROOT, 'src/data/comic-current-editions.json'), 'utf8'));
  const labels = JSON.parse(await readFile(path.join(ROOT, 'src/data/comic-display-labels.json'), 'utf8'));
  const expected = { g: 316, 'xiii-r': 49, xiv: 133 };
  const pacing = manifest.books.g?.revision === 'g-pacing-5508929170ca'
    && ['xiii-r-pacing-871ae2eed74f', 'xiii-r-sequence-20261130'].includes(manifest.books['xiii-r']?.revision)
    && ['ixiv-pacing-918d11096784', 'ixiv-sequence-20261130'].includes(manifest.books.ixiv?.revision);
  if (pacing) { expected.g = 318; expected['xiii-r'] = 54; }
  const chapterOne = manifest.books.ixiv?.revision === 'ixiv-chapter-one-20261206';
  const book = manifest.books.ixiv;
  const phoneId = 'ixiv-phone-r3-a802c46007f1';
  const phone = book?.publisherRelease === phoneId;
  if (phone && (book.revision !== phoneId || book.contentRevision !== phoneId ||
      book.pdfSha256 !== 'a802c46007f11e0f316e39e7949e8b8821faeaa48c2605c7ad3a2605ff6e1069' ||
      book.pdfBytes !== 231366070 || book.releaseTag !== 'techops-' + phoneId ||
      book.pdfFilename !== 'TechOps-Hero-I-XIV-Phone-Edition-R3.pdf' ||
      Object.keys(book.pageDimensions ?? {}).length !== 577)) {
    throw new Error('Phone R3 identity or dimensions changed');
  }
  const clarityId = 'ixiv-chapter-clarity-61a1d4c397a2';
  const recovery = book?.publisherRelease === clarityId + '-recovery';
  if (recovery && (book.contentRevision !== clarityId ||
      book.mediaCommit !== '6007f509a6b9607f2c97fe4be4ad9168a3912eb8' ||
      book.pdfSha256 !== 'd1927410a5ab2c459620ae66eb88d63b4d6c47f21d6e17e483848fa675ad5baf')) {
    throw new Error('Clarity recovery assets differ from the approved release');
  }
  const clarity = book?.revision === 'ixiv-chapter-clarity-r2-20261213'
    && (book.publisherRelease === clarityId || recovery);
  const opening = manifest.books.g?.revision === 'g-pacing-5508929170ca'
    && manifest.books['xiii-r']?.revision === 'xiii-r-opening-20261130'
    && (phone || clarity || chapterOne || manifest.books.ixiv?.revision === 'ixiv-opening-20261130');
  if (opening) { expected.g = 318; expected['xiii-r'] = 52; }
  if (Object.hasOwn(manifest.books, 'ixiv')) {
    expected.ixiv = phone ? 577 : clarity ? 552 : chapterOne ? 511 : opening ? 510 : pacing ? 512 : 514;
    if (manifest.books.ixiv.imagePath !== 'techops-comic/volumes-i-xiv/' ||
        !labels.ixiv?.label || !labels.ixiv?.title ||
        manifest.imageCount !== Object.values(expected).reduce((sum, n) => sum + n, 0)) {
      throw new Error('I–XIV registration or total image count is invalid');
    }
  }
  for (const [id, count] of Object.entries(expected)) {
    const book = manifest.books[id];
    if (book?.pageCount !== count || !/^[a-f0-9]{64}$/.test(book.pdfSha256)) throw new Error(`Invalid current book: ${id}`);
    validateBookPins(manifest, id);
  }
  const removed = await retireEarlierComicAssets(distRoot);
  const publication = {
    schemaVersion: 1,
    publication: 'full-collection-20261110',
    sourceCommit: process.env.GITHUB_SHA || null,
    earlierEditionsPublic: false,
    imageCount: manifest.imageCount,
    books: Object.entries(expected).map(([id]) => ({ id, ...labels[id], pageCount: manifest.books[id].pageCount, pdfUrl: manifest.books[id].pdfUrl, pdfSha256: manifest.books[id].pdfSha256, pdfBytes: manifest.books[id].pdfBytes, mediaCommit: manifest.books[id].mediaCommit || manifest.mediaCommit, imageBase: manifest.books[id].imageBase, publisherRelease: manifest.books[id].publisherRelease || null, contentRevision: manifest.books[id].contentRevision || null })),
    removedAssetCount: removed.length,
    removedBytes: removed.reduce((sum, item) => sum + item.bytes, 0),
  };
  await writeFile(path.join(distRoot, 'techops-comic/publication.json'), JSON.stringify(publication, null, 2) + '\n');
  let deployedBytes = 0;
  for (const file of await filesUnder(distRoot)) deployedBytes += (await lstat(path.join(distRoot, file))).size;
  if (deployedBytes > 1000000000) throw new Error(`Deployment exceeds Pages budget: ${deployedBytes}`);
  console.log(JSON.stringify({ ...publication, deployedBytes, removed }, null, 2));
  return publication;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await finalizePublication();

