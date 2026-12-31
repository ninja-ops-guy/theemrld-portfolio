// Reconstruct the single fast-start MP4 before Vite copies public/. Parts stay off the site.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { SCREENING_FILMS } from '../public/music-videos/catalog.mjs';

const id = 'memory-palace-r88';
const film = SCREENING_FILMS.find(entry => entry.id === id);
if (film?.media !== `../terminal-media/${id}.mp4`) {
  throw new Error('Missing Memory Palace R8.8 screening entry');
}
const chunks = await Promise.all(Array.from({length: 6}, (_, i) =>
  readFile(new URL(`../screening-source/${id}.part0${i}`, import.meta.url))
));
const video = Buffer.concat(chunks);
if (video.length !== film.mediaBytes ||
    createHash('sha256').update(video).digest('hex') !== film.mediaSha256) {
  throw new Error('Memory Palace R8.8 screening copy failed its integrity check');
}
await writeFile(new URL(`../public/terminal-media/${id}.mp4`, import.meta.url), video);
