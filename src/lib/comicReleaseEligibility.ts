type ReleaseBooks = Readonly<Record<string, { publisherRelease?: string } | undefined>>;

// These are the existing owner-approved combined-edition releases. Registering
// source or adding a book to the manifest does not, by itself, approve it.
export const APPROVED_COMBINED_COMIC_RELEASES = Object.freeze([
  'ixiv-9b2f94974027',
  'ixiv-opening-a0f2b1be2cf4',
  'ixiv-chapter-one-3d5b57a3fa4b',
  'ixiv-chapter-clarity-61a1d4c397a2',
  'ixiv-chapter-clarity-61a1d4c397a2-recovery',
]);

export function getComicReleaseEligibility(books: ReleaseBooks) {
  const ixivReady = APPROVED_COMBINED_COMIC_RELEASES.includes(books.ixiv?.publisherRelease ?? '');
  const editionOrder = ixivReady ? ['ixiv', 'g', 'xiii-r', 'xiv'] : ['g', 'xiii-r', 'xiv'];
  const defaultEdition: 'ixiv' | 'g' = ixivReady ? 'ixiv' : 'g';
  return { editionOrder, defaultEdition };
}

// The combined edition already contains all volumes; do not restart at G.
export function getNextComicEdition(editionOrder: readonly string[], id: string) {
  const index = editionOrder.indexOf(id);
  return id === 'ixiv' || index < 0 ? undefined : editionOrder[index + 1];
}
