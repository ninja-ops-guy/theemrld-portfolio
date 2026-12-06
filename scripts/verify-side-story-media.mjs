import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const releases = JSON.parse(await readFile(new URL('../src/data/comic-side-stories.json', import.meta.url), 'utf8'));

for (const story of releases) {
  const folder = new URL('../public/' + story.directory, import.meta.url);
  const files = story.pageTitles.map((_, i) => String(i + 1).padStart(3, '0') + '.webp');
  files.push(story.pdf);
  const expected = (await readFile(new URL('SHA256SUMS', folder), 'utf8')).trimEnd().split('\n');
  if (expected.length !== files.length) throw new Error('Incomplete side-story checksums: ' + story.id);
  for (const [index, name] of files.entries()) {
    const content = await readFile(new URL(name, folder));
    const hash = createHash('sha256').update(content).digest('hex');
    if (expected[index] !== hash + '  ' + name) throw new Error('Side-story media checksum mismatch: ' + name);
  }
  console.log('Verified ' + story.pageTitles.length + ' pages and PDF for ' + story.label);
}
