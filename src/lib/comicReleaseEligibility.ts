type ReleaseBooks = Readonly<Record<string, { publisherRelease?: string; pageCount?: number } | undefined>>;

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
  const ixivReady = books.ixiv?.pageCount === 552 && APPROVED_COMBINED_COMIC_RELEASES.includes(books.ixiv?.publisherRelease ?? '');
  return {
    editionOrder: ixivReady ? ['ixiv'] : [],
    defaultEdition: ixivReady ? 'ixiv' as const : null,
  };
}

// There is no reviewed cross-edition page map. A historical numeric page is
// not an address in the current combined edition.
export function retiredComicLink(params: URLSearchParams, current: 'ixiv' | null) {
  const edition = params.get('edition');
  if (edition === current || (edition === null && !params.has('page'))) return null;
  const shelf = new URLSearchParams({ retired: '1' });
  if (params.get('from') === 'world') shelf.set('from', 'world');
  return shelf;
}

type ShelfSection = { start: number; end: number; kind: string; label: string; title: string };

export function getComicVolumeShelf(sections: readonly ShelfSection[]) {
  return sections.filter(section => section.kind === 'volume').sort((a, b) => a.start - b.start).map(section => {
    if (section.label === 'Iona interlude') return { ...section, label: 'Interlude', title: 'Iona’s Revenge' };
    if (section.label === 'Chapter One') return { ...section, label: 'Volume I' };
    return { ...section, label: section.label.replace(/^Vol\. /, 'Volume ') };
  });
}

// Machine-only scene locators remain in source but are not public navigation.
export function isPublicComicScene(title: string) {
  return !/\bCH\d+-P\d+\b/i.test(title);
}

export const VOLUME_XIII_OPENING_PAGE = 363;

// Intent is ephemeral and supplied only by the shelf card, never from a URL,
// saved bookmark, or page controls.
export function shouldPlayComicVolumeOpening(
  edition: string, page: number, fromShelfCard: boolean, retired: boolean, reducedMotion: boolean,
) {
  return edition === 'ixiv' && page === VOLUME_XIII_OPENING_PAGE && fromShelfCard && !retired && !reducedMotion;
}
