import { Navigate, useSearchParams } from 'react-router-dom';
import LatestComicReader from './LatestComicReader';
import source from '../data/comic-current-editions.json';
import { findSideStory } from '../data/comicSideStories';

/** Only the current books are public. Historical page numbers are not interchangeable. */
export default function TechOpsComic() {
  const [params] = useSearchParams();
  const edition = params.get('edition');
  const current = edition === 'g' || edition === 'xiii-r' || edition === 'xiv' || (edition === 'ixiv' && ['ixiv-9b2f94974027', 'ixiv-opening-a0f2b1be2cf4', 'ixiv-chapter-one-3d5b57a3fa4b', 'ixiv-chapter-clarity-61a1d4c397a2', 'ixiv-chapter-clarity-61a1d4c397a2-recovery'].includes((source.books as Record<string, {publisherRelease?: string}>).ixiv?.publisherRelease ?? ''));
  if (current || (!edition && !params.has('page'))) return <LatestComicReader key={edition === 'xiii-r' ? 'xiii-r' : 'collection'} />;
  if (findSideStory(edition)) return <LatestComicReader key="collection" />;

  // Retired editions go to the correct current book, not to an unrelated old page number.
  const destination = edition === 'xiii' ? 'xiii-r' : 'g';
  const query = new URLSearchParams({ edition: destination });
  if (params.get('from') === 'world') query.set('from', 'world');
  return <Navigate replace to={{ pathname: '/comic', search: `?${query}` }} />;
}
