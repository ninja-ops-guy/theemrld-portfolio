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
// The client passcode does not make static asset URLs private. Only exact authorized review cuts are listed.
export const SCREENING_FILMS = Object.freeze([
  Object.freeze({
    "id": "erosion-r541",
    "title": "Erosion of the Self",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/erosion-r541.mp4",
    "poster": "../terminal-media/erosion-r541.webp",
    "description": "Creator-authorized under-construction screening cut R5.41; not an artistic final or public-release master.",
    "runtimeSeconds": 241.7,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R5.41",
    "screeningEvidence": "creator-authorized-screening-2026-12-30",
    "mediaBytes": 50963109,
    "mediaSha256": "2a1a81b04a1444ea75b8fff6ae9f0656ca07159d9ece228ab03ca8095caf991c",
    "posterBytes": 41656,
    "posterSha256": "de72ff9c9a5ffd36870f588ed48412d1b8e41d278ed148a111cb6a77316fb485"
  }),
  Object.freeze({
    "id": "idle-r5-exact-audio",
    "title": "Idle (Price of Pain)",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/idle-r5-exact-audio.mp4",
    "poster": "../terminal-media/idle-r5-exact-audio.webp",
    "description": "Creator-authorized under-construction R5 title-only interim screening cut, with original audio retained. Animation polish remains; not an artistic final.",
    "runtimeSeconds": 104.8,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R5 (interim)",
    "screeningEvidence": "creator-authorized-screening-2026-12-30",
    "mediaBytes": 21433057,
    "mediaSha256": "12eebacdd3ab1e2419280b97df275215566292f1041e53cfa56ea01f225a9695",
    "posterBytes": 30670,
    "posterSha256": "149660e3f2cc2a95ed77167aeed31571b5ea50e9c41988b6b8d9a253a763979b"
  }),
  Object.freeze({
    "id": "starstruck-blue-r918",
    "title": "Starstruck Blue",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/starstruck-blue-r918.mp4",
    "poster": "../terminal-media/starstruck-blue-r918.webp",
    "description": "Creator-authorized under-construction R9.18 screening cut; the full current production recording is present. Artistically provisional; not a final animation.",
    "runtimeSeconds": 63.151995,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R9.18",
    "screeningEvidence": "creator-authorized-screening-2026-12-30",
    "mediaBytes": 18154805,
    "mediaSha256": "18811d4383cb57ce2679bb10ea45ed75f56bed8013a5b26265ac18db99109f43",
    "posterBytes": 253450,
    "posterSha256": "584e21f8eeb8eaecf2b9f855942ce05b7c887780120646d71333d3ae2c11086d"
  }),
  Object.freeze({
    "id": "sense-of-direction-r5c",
    "title": "Sense of Direction",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/sense-of-direction-r5c.mp4",
    "poster": "../terminal-media/sense-of-direction-r5c.webp",
    "description": "Creator-authorized under-construction R5C screening cut. Not an artistic final or public-release master.",
    "runtimeSeconds": 93.374981,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R5C",
    "screeningEvidence": "creator-authorized-screening-2026-12-30",
    "mediaBytes": 10253138,
    "mediaSha256": "67896f5abe8061657cfff681e099d7752e5c934c28a5ed7799b7cad1ad076876",
    "posterBytes": 21182,
    "posterSha256": "b4bdd1f5953cd415c0ea4a4b41360c7510e04da55b3a2fc189557c29804b0d96"
  }),
  Object.freeze({
    "id": "worth-it-r61",
    "title": "Worth It",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/worth-it-r61.mp4",
    "poster": "../terminal-media/worth-it-r61.webp",
    "description": "Creator-authorized under-construction R6.1 screening cut. Not an artistic final or public-release master.",
    "runtimeSeconds": 185.333323,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R6.1",
    "screeningEvidence": "creator-authorized-screening-2026-12-30",
    "mediaBytes": 19628489,
    "mediaSha256": "820b887d833806636b6e2f65f184a364bc0caf49913e67d14c6825b1daed7bc8",
    "posterBytes": 36822,
    "posterSha256": "c83750ebfcabca569d6887c4289b92e7f0b957c8096555c1ada31f596de0c8cf"
  }),
  Object.freeze({
    "id": "nostalgia-r4",
    "title": "Feeling Like Nostalgia",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/nostalgia-r4.mp4",
    "poster": "../terminal-media/nostalgia-r4.webp",
    "description": "Creator-authorized under-construction R4 screening cut; continuity insert corrected, original song retained. Not an artistic final or public-release master.",
    "runtimeSeconds": 82.64,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R4",
    "screeningEvidence": "creator-authorized-screening-2026-12-30",
    "mediaBytes": 32377034,
    "mediaSha256": "6e3c07aa2348d964e34fe04282540c4c6187e3a083737cc5ca5e9b6dd32b26ac",
    "posterBytes": 14502,
    "posterSha256": "1ab7d426086dcb382f156bbf5f2f952f870e30fda10aad279fad6f3c61b23538"
  })
]);
const localVideo = /^\.\.\/terminal-media\/[a-z0-9-]+\.mp4$/;
const localPoster = /^\.\.\/terminal-media\/[a-z0-9-]+\.webp$/;
// Screening copies use the same exact flat terminal-media path grammar as the released trailer.
// Paired file slugs must equal the approved review ID and have exact byte/hash metadata.
const screeningVideo = /^\.\.\/terminal-media\/([a-z0-9-]+)\.mp4$/;
const screeningPoster = /^\.\.\/terminal-media\/([a-z0-9-]+)\.webp$/;
const sha256 = /^[a-f0-9]{64}$/;
const maxGitFileBytes = 100*1024*1024;
function boundSizeAndHash(bytes,hash) {
  return Number.isSafeInteger(bytes) && bytes > 0 && bytes <= maxGitFileBytes &&
    typeof hash === 'string' && sha256.test(hash);
}
function boundMedia(item,state) {
  if (state === 'published') return localVideo.test(item.media) && localPoster.test(item.poster);
  if (typeof item.media !== 'string' || typeof item.poster !== 'string') return false;
  const media = screeningVideo.exec(item.media), poster = screeningPoster.exec(item.poster);
  return Boolean(media && poster && media[1] === poster[1] && media[1] === item.id &&
    boundSizeAndHash(item.mediaBytes,item.mediaSha256) &&
    boundSizeAndHash(item.posterBytes,item.posterSha256));
}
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
    !boundMedia(item,state) ||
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
