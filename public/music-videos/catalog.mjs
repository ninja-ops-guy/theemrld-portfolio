// The existing release-only list stays separate. Never add a private-only review, a Drive/Library link, or an unapproved upload.
// Ordered films require a separately verified comic/story placement; trailers stay unplaced.
export const PUBLIC_FILMS = Object.freeze([
  Object.freeze({
    id: 'despair-nights-dried-trailer',
    title: 'Despair Nights Dried',
    kind: 'Album trailer',
    state: 'published',
    media: '../terminal-media/despair-nights-dried.mp4',
    poster: '../terminal-media/despair-nights-dried.webp',
    description: 'The existing Defied Stars album trailer, already featured on K Terminal.',
    runtimeSeconds: null,
    chronology: null,
    comicHref: null,
    publicationEvidence: 'existing-k-terminal-terminal-media'
  })
]);
// Only specifically authorized, server-published screening derivatives may enter this list.
// The client passcode does not make static asset URLs private. No new films are cleared here.
export const SCREENING_FILMS = Object.freeze([]);
const localVideo = /^\.\.\/terminal-media\/[a-z0-9-]+\.mp4$/;
const localPoster = /^\.\.\/terminal-media\/[a-z0-9-]+\.webp$/;
function reviewedComic(href) {
  if (href === '../#/comic') return true;
  if (typeof href !== 'string') return false;
  const match = /^\.\.\/#\/comic\?edition=ixiv&page=([1-9][0-9]*)$/.exec(href);
  return Boolean(match && Number(match[1]) <= 552);
}
function eligible(item,state,ids,order) {
  const evidence = state === 'published' ? item?.publicationEvidence : item?.screeningEvidence;
  if (!item || item.state !== state || typeof evidence !== 'string' || !evidence.trim() ||
    !/^[a-z0-9-]+$/.test(item.id) || ids.has(item.id) ||
    typeof item.title !== 'string' || !item.title.trim() ||
    typeof item.description !== 'string' || !item.description.trim() ||
    !['Music video','Album trailer'].includes(item.kind) ||
    !localVideo.test(item.media) || !localPoster.test(item.poster) ||
    !(item.runtimeSeconds===null || (Number.isFinite(item.runtimeSeconds)&&item.runtimeSeconds>0)) ||
    !(item.chronology===null || (Number.isInteger(item.chronology)&&item.chronology>0&&!order.has(item.chronology))) ||
    !(item.comicHref===null || reviewedComic(item.comicHref))) return false;
  if (state === 'screening' &&
    !(typeof item.revision === 'string' && item.revision.trim() && Number.isFinite(item.runtimeSeconds) && item.runtimeSeconds > 0)) return false;
  ids.add(item.id);
  if (item.chronology !== null) order.add(item.chronology);
  return true;
}
const byOrder = (a,b) => (a.chronology??Infinity) - (b.chronology??Infinity);
export function publicCatalogue(entries) {
  const ids = new Set(), order = new Set();
  return entries.filter(item=>eligible(item,'published',ids,order)).sort(byOrder);
}
export function screeningCatalogue(published, screening) {
  const ids = new Set(), order = new Set();
  return [
    ...published.filter(item=>eligible(item,'published',ids,order)),
    ...screening.filter(item=>eligible(item,'screening',ids,order))
  ].sort(byOrder);
}
export function formatRuntime(seconds) {
  if (!Number.isFinite(seconds)||seconds<=0) return 'Duration shown by player';
  const s=Math.round(seconds);
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
}
