import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function readPinned(path, expected) {
  const bytes = readFileSync(path);
  if (expected && digest(bytes) !== expected) throw new Error('Side-story checksum mismatch: ' + path);
  return bytes;
}

function pageDescriptions(root, story, held) {
  if (!story.descriptionsSha256) return [];
  const path = join(root, held ? '.private-comic-preview' : 'publishing/side-stories', story.id + '-page-descriptions.json');
  const entries = JSON.parse(readPinned(path, story.descriptionsSha256).toString('utf8'));
  if (!Array.isArray(entries) || entries.length !== story.pageTitles.length || entries.some((entry, i) =>
    entry?.page !== i + 1 || entry.title !== story.pageTitles[i] || typeof entry.description !== 'string' || !entry.description.trim())) {
    throw new Error('Invalid side-story page descriptions: ' + story.id);
  }
  return entries.map(entry => entry.description);
}

// The public reader, dev server, and production build share this selection and verification step.
export function loadSideStories(root, privatePreview = false) {
  const catalogue = JSON.parse(readFileSync(join(root, 'src/data/comic-side-stories.json'), 'utf8'));
  const stories = [];
  const privateAssets = new Map();
  for (const story of catalogue) {
    const held = story.publication === 'held';
    if (!held && story.publication !== 'published') throw new Error('Unknown publication state: ' + story.id);
    if (held) {
      // Vite copies publicDir verbatim. Refuse stale staging in this held revision.
      const publicStory = join(root, 'public', story.directory);
      if (existsSync(publicStory)) throw new Error('Move held side-story media out of public: ' + publicStory);
      const legacyText = join(root, 'src/data', story.id + '-page-descriptions.json');
      if (existsSync(legacyText)) throw new Error('Move held page descriptions out of src/data: ' + legacyText);
      if (!privatePreview) continue;
      if (!story.mediaManifestSha256 || !story.descriptionsSha256) throw new Error('Missing private preview pins: ' + story.id);
    }

    const folder = join(root, held ? '.private-comic-preview' : 'public', story.directory);
    const manifest = story.mediaManifestSha256 ? join(root, 'publishing/side-stories', story.id + '.sha256') : join(folder, 'SHA256SUMS');
    const lines = readPinned(manifest, story.mediaManifestSha256).toString('utf8').trimEnd().split('\n');
    const names = story.pageTitles.map((_, i) => String(i + 1).padStart(3, '0') + '.webp');
    names.push(story.pdf);
    if (lines.length !== names.length) throw new Error('Incomplete side-story checksums: ' + story.id);
    for (const [i, name] of names.entries()) {
      const bytes = readFileSync(join(folder, name));
      if (lines[i] !== digest(bytes) + '  ' + name) throw new Error('Side-story media checksum mismatch: ' + name);
      if (held) privateAssets.set(story.directory + name, bytes);
    }
    stories.push({ ...story, pageDescriptions: pageDescriptions(root, story, held) });
  }
  return { stories, privateAssets };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = loadSideStories(process.cwd(), process.env.VITE_PRIVATE_COMIC_PREVIEW === '1');
  console.log('Verified side stories: ' + (result.stories.map(story => story.label).join(', ') || 'none selected'));
}
