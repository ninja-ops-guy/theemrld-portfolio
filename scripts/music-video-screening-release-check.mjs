// Validate the approved screening derivatives and actual uncompressed build footprint.
// This is intentionally an offline local filesystem gate. It never fetches media or publishes.
import { createReadStream } from 'node:fs';
import { lstat, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PUBLIC_FILMS, SCREENING_FILMS, screeningCatalogue } from '../public/music-videos/catalog.mjs';
import {previewBinding} from '../public/music-videos/preview.mjs';

export const PAGE_LIMIT_BYTES = 1_000_000_000;
const SCREENING_DIR = 'terminal-media';
const BASELINE_MEDIA = new Set([
  'terminal-media/despair-nights-dried-cover.webp',
  'terminal-media/despair-nights-dried.mp4',
  'terminal-media/despair-nights-dried.webp'
]);
const MAX_GIT_FILE_BYTES = 100 * 1024 * 1024;

async function filesUnder(root) {
  const rootInfo = await lstat(root);
  if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) throw Error('Expected real directory for build/staging root');
  const rows = [];
  async function walk(folder, relative='') {
    for (const name of (await readdir(folder)).sort()) {
      const absolute = path.join(folder,name);
      const rel = relative ? relative+'/'+name : name;
      const info = await lstat(absolute);
      if (info.isDirectory() && !info.isSymbolicLink()) await walk(absolute,rel);
      else if (info.isFile() && !info.isSymbolicLink()) rows.push({path:rel,bytes:info.size});
      else throw Error(`Non-regular build asset: ${rel}`);
    }
  }
  await walk(root);
  return rows;
}

async function hashFile(file) {
  const hash = createHash('sha256');
  for await (const part of createReadStream(file)) hash.update(part);
  return hash.digest('hex');
}

function boundInventory(entries,published) {
  const approved = screeningCatalogue(published,entries).filter(f=>f.state==='screening');
  if (approved.length !== entries.length) throw Error('Screening manifest contains rejected, duplicate, or unbound entries');
  const expected = new Map();
  for (const film of approved) for (const [url,bytes,sha256] of [
    [film.media,film.mediaBytes,film.mediaSha256],
    [film.poster,film.posterBytes,film.posterSha256]
  ]) {
    const rel = url.slice(3);
    if (expected.has(rel) || BASELINE_MEDIA.has(rel) || !rel.startsWith(SCREENING_DIR+'/') || bytes > MAX_GIT_FILE_BYTES) {
      throw Error('Screening media path or size not eligible');
    }
    expected.set(rel,{bytes,sha256,film:film.id,revision:film.revision});
  }
  // Preview attachments must be separately approved local media, even for the baseline trailer.
  for (const film of screeningCatalogue(published,entries)) {
    const binding=previewBinding(film);
    if (!binding) continue;
    const rel=binding.url.slice(3);
    if (expected.has(rel) || BASELINE_MEDIA.has(rel)) throw Error('Duplicate preview path');
    expected.set(rel,{bytes:binding.bytes,sha256:binding.sha256,film:film.id,revision:film.revision??'published trailer preview'});
  }
  return expected;
}

async function checkInventory(root,expected) {
  const screenRoot = path.join(root,SCREENING_DIR);
  const rows = await filesUnder(screenRoot);
  const actualPaths = new Set(rows.map(row=>SCREENING_DIR+'/'+row.path));
  const allowedPaths = new Set([...BASELINE_MEDIA,...expected.keys()]);
  if (actualPaths.size !== allowedPaths.size || [...actualPaths].some(rel=>!allowedPaths.has(rel))) {
    throw Error('Terminal-media file inventory differs from approved baseline and screening manifest');
  }
  const seen = [];
  for (const row of rows) {
    const rel = SCREENING_DIR+'/'+row.path;
    if (BASELINE_MEDIA.has(rel)) continue;
    const wanted = expected.get(rel);
    if (!wanted) throw Error(`Unexpected screening asset: ${rel}`);
    if (row.bytes !== wanted.bytes) throw Error(`Screening asset byte size mismatch: ${rel}`);
    const sha256 = await hashFile(path.join(root,rel));
    if (sha256 !== wanted.sha256) throw Error(`Screening asset SHA-256 mismatch: ${rel}`);
    seen.push({path:rel,bytes:row.bytes,sha256,film:wanted.film,revision:wanted.revision});
  }
  return seen;
}

export async function inspectScreeningRelease({
  publicRoot,distRoot,entries=SCREENING_FILMS,published=PUBLIC_FILMS,limitBytes=PAGE_LIMIT_BYTES
}) {
  if (!Number.isSafeInteger(limitBytes) || limitBytes<=0 || limitBytes>PAGE_LIMIT_BYTES) throw Error('Invalid build capacity limit');
  // Validate both pre-build source files and the exact deployed files; no accidental substitution.
  const expected = boundInventory(entries,published);
  if (!expected.size) throw Error('No screening derivatives bound to this review batch');
  const dist = path.resolve(distRoot);
  const all = await filesUnder(dist);
  const bytes = all.reduce((sum,file)=>sum+file.bytes,0);
  if (!Number.isSafeInteger(bytes) || bytes >= limitBytes) throw Error(`Uncompressed site size ${bytes} reaches or exceeds limit ${limitBytes}`);
  const sourceFiles = await checkInventory(path.resolve(publicRoot),expected);
  const deployedFiles = await checkInventory(dist,expected);
  const screeningBytes = deployedFiles.reduce((sum,file)=>sum+file.bytes,0);
  return {
    status:'PASS',scope:'Actual uncompressed regular files and source/deployed screening SHA-256; no playback or privacy claim',
    commit:process.env.GITHUB_SHA || null,
    regularBuildFileCount:all.length,uncompressedDistBytes:bytes,limitBytes,
    remainingBytes:limitBytes-bytes,screeningFiles:deployedFiles.length,screeningBytes,
    sourceFiles,deployedFiles
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  // Fixed command scope used by CI. Synthetic tests call the exported function in isolated temp dirs.
  const args = process.argv.slice(2);
  if (args.length !== 4 || args[0] !== '--public' || args[2] !== '--dist') {
    throw Error('Usage: node scripts/music-video-screening-release-check.mjs --public public --dist dist');
  }
  const result = await inspectScreeningRelease({publicRoot:args[1],distRoot:args[3]});
  console.log(JSON.stringify(result,null,2));
}
