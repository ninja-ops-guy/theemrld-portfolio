// Release-only catalogue. Never add a private review, a Drive/Library link, or an unapproved public upload.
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
const localVideo = /^\.\.\/terminal-media\/[a-z0-9-]+\.mp4$/;
const localPoster = /^\.\.\/terminal-media\/[a-z0-9-]+\.webp$/;
const reviewedComic = /^\.\.\/#\/comic(?:\?volume=[a-z0-9-]+)?$/;
export function publicCatalogue(entries) {
  const ids=new Set(), order=new Set();
  return entries.filter(item=>{
    if (!item || item.state!=='published' || !item.publicationEvidence ||
      !/^[a-z0-9-]+$/.test(item.id) || ids.has(item.id) ||
      typeof item.title!=='string' || !item.title.trim() ||
      !['Music video','Album trailer'].includes(item.kind) ||
      !localVideo.test(item.media) || !localPoster.test(item.poster) ||
      !(item.runtimeSeconds===null || (Number.isFinite(item.runtimeSeconds)&&item.runtimeSeconds>0)) ||
      !(item.chronology===null || (Number.isInteger(item.chronology)&&item.chronology>0&&!order.has(item.chronology))) ||
      !(item.comicHref===null || reviewedComic.test(item.comicHref))) return false;
    ids.add(item.id); if (item.chronology!==null) order.add(item.chronology); return true;
  }).sort((a,b)=>(a.chronology??Infinity)-(b.chronology??Infinity));
}
export function formatRuntime(seconds) {
  if (!Number.isFinite(seconds)||seconds<=0) return 'Duration shown by player';
  const s=Math.round(seconds);
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
}
