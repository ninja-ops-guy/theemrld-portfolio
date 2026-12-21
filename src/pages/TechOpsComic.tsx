import { Link, Navigate, useSearchParams } from 'react-router-dom';
import LatestComicReader from './LatestComicReader';
import source from '../data/comic-current-editions.json';
import displayLabels from '../data/comic-display-labels.json';
import { getComicReleaseEligibility, retiredComicLink } from '../lib/comicReleaseEligibility';

const { defaultEdition } = getComicReleaseEligibility(source.books);

/** A retired link can reopen the shelf, never guess a new page number. */
export default function TechOpsComic() {
  const [params] = useSearchParams();
  if (!defaultEdition) return <main><h1>TechOps Hero</h1><p>The current collection is unavailable.</p><Link to={params.get('from') === 'world' ? '/k/terminal' : '/terminal'}>Back to K Terminal</Link></main>;
  const shelf = retiredComicLink(params, defaultEdition);
  if (shelf) return <Navigate replace to={{ pathname: '/comic', search: `?${shelf}` }} />;
  return <LatestComicReader book={{ ...source.books[defaultEdition], ...displayLabels[defaultEdition] }} />;
}
