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
    "posterSha256": "de72ff9c9a5ffd36870f588ed48412d1b8e41d278ed148a111cb6a77316fb485",
    "preview": "../terminal-media/erosion-r541-preview.mp4",
    "previewBytes": 215393,
    "previewSha256": "49cd44ffedbfacffa0ae0f27ec17b03b39fa631a7a4f61a844130d768ffd2dc2"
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
    "posterSha256": "149660e3f2cc2a95ed77167aeed31571b5ea50e9c41988b6b8d9a253a763979b",
    "preview": "../terminal-media/idle-r5-exact-audio-preview.mp4",
    "previewBytes": 247132,
    "previewSha256": "fe6535c0e1a0b99ff7766aa9a5043211454a88a6a585c61761e397ff05d4d390"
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
    "posterSha256": "584e21f8eeb8eaecf2b9f855942ce05b7c887780120646d71333d3ae2c11086d",
    "preview": "../terminal-media/starstruck-blue-r918-preview.mp4",
    "previewBytes": 476644,
    "previewSha256": "9d0a1a920ee3435f517166a11a80b69590969743047d4e6125704d43f47c3c5c"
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
    "posterSha256": "b4bdd1f5953cd415c0ea4a4b41360c7510e04da55b3a2fc189557c29804b0d96",
    "preview": "../terminal-media/sense-of-direction-r5c-preview.mp4",
    "previewBytes": 238492,
    "previewSha256": "2240b8040c35807ec57a14bceb44e0f8ff8deb2bdb2a7151b9cf35dee9363e86"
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
    "posterSha256": "c83750ebfcabca569d6887c4289b92e7f0b957c8096555c1ada31f596de0c8cf",
    "preview": "../terminal-media/worth-it-r61-preview.mp4",
    "previewBytes": 239095,
    "previewSha256": "280c3118c8d7f60c893647f6f4071aa5996abf523baab8de1fa93502c91d3a76"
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
    "posterSha256": "1ab7d426086dcb382f156bbf5f2f952f870e30fda10aad279fad6f3c61b23538",
    "preview": "../terminal-media/nostalgia-r4-preview.mp4",
    "previewBytes": 179524,
    "previewSha256": "f2b8eb9aabcdc5969faba776de569f18b50e9960c3465145d4e5bb0282724698"
  }),
  Object.freeze({
    "id": "enough-time-r6",
    "title": "I Didn’t Have Enough Time",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/enough-time-r6.mp4",
    "poster": "../terminal-media/enough-time-r6.webp",
    "description": "Creator-authorized under-construction R6 screening cut; not an artistic final or public-release master.",
    "runtimeSeconds": 282.166667,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R6",
    "screeningEvidence": "creator-authorized-screening-2026-12-31-five-only",
    "mediaBytes": 65335391,
    "mediaSha256": "f763cdc62424083bd91cff42f78337b3974cf4984b6b9935fb7faf410dd37085",
    "posterBytes": 32868,
    "posterSha256": "3157a8c26b1ea08ed7e7a2773e50c1c2c3feb274d236167bd30439ce4b2e9822",
    "preview": "../terminal-media/enough-time-r6-preview.mp4",
    "previewBytes": 152726,
    "previewSha256": "cb492c596d589ce327063c64e267352cab69ce26fde84b37049505327e3f9316"
  }),
  Object.freeze({
    "id": "chariot-el-r2",
    "title": "The Chariot",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/chariot-el-r2.mp4",
    "poster": "../terminal-media/chariot-el-r2.webp",
    "description": "Creator-authorized under-construction El R2 screening cut; not an artistic final or public-release master.",
    "runtimeSeconds": 96.4,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "El R2",
    "screeningEvidence": "creator-authorized-screening-2026-12-31-five-only",
    "mediaBytes": 75218739,
    "mediaSha256": "68e8d253baf2c3d4dc818daca7b5356e999f100291ee4919450eec0a2bf28cc2",
    "posterBytes": 52674,
    "posterSha256": "d9c280768c417cdb95e1b9905e73d4f233f673d4657bf432227d62572ceb7c88",
    "preview": "../terminal-media/chariot-el-r2-preview.mp4",
    "previewBytes": 1068033,
    "previewSha256": "e2bfec2498d31fd801c58eed3aaeb012cb3102ca690ecc04d8138d3dd6b3dc23"
  }),
  Object.freeze({
    "id": "chariot-el-r1-promo",
    "title": "The Chariot — Promo",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/chariot-el-r1-promo.mp4",
    "poster": "../terminal-media/chariot-el-r1-promo.webp",
    "description": "Creator-authorized under-construction 20-second R1 promo; separate from the El R2 song video.",
    "runtimeSeconds": 20.25,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R1 Promo",
    "screeningEvidence": "creator-authorized-screening-2026-12-31-chariot-promo",
    "mediaBytes": 5417958,
    "mediaSha256": "7266db2d8c9ece17800c0d80c664c99b66771e54e1569527332267f220c8781e",
    "posterBytes": 31020,
    "posterSha256": "0e60875262702a6a6c2266b92f60477495c10220f693267c99c5390ec355a504",
    "preview": "../terminal-media/chariot-el-r1-promo-preview.mp4",
    "previewBytes": 516206,
    "previewSha256": "87ae4b145e01bc08d2adcde56ae2680fe6afb85a6be7ae225607503b72824c92"
  }),
  Object.freeze({
    "id": "when-we-were-together-r22",
    "title": "When We Were Together",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/when-we-were-together-r22.mp4",
    "poster": "../terminal-media/when-we-were-together-r22.webp",
    "description": "Creator-authorized under-construction R22 screening cut; not an artistic final or public-release master.",
    "runtimeSeconds": 127.633333,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R22",
    "screeningEvidence": "creator-authorized-screening-2026-12-31-five-only",
    "mediaBytes": 37418212,
    "mediaSha256": "0f28dd7a712bcb32816e1a5e24b92ee5d439eca979088d393ccbae456035cb2a",
    "posterBytes": 15370,
    "posterSha256": "76f89528dd33c940fb055f79d7e0e39c39db86da4626299a2094710b02abee3b",
    "preview": "../terminal-media/when-we-were-together-r22-preview.mp4",
    "previewBytes": 202824,
    "previewSha256": "f4f9d735d75f9b0cf709cc8d6aa90f694d93edbe5d256ec04d20f9086e9c6e5b"
  }),
  Object.freeze({
    "id": "running-back-roads-r2",
    "title": "Running Back Roads",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/running-back-roads-r2.mp4",
    "poster": "../terminal-media/running-back-roads-r2.webp",
    "description": "Creator-authorized under-construction R2 screening cut; not an artistic final or public-release master.",
    "runtimeSeconds": 221.6,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R2",
    "screeningEvidence": "creator-authorized-screening-2026-12-31-five-only",
    "mediaBytes": 75106682,
    "mediaSha256": "706606356b0932efcd5f49e522563c1eb405c8ae5483f699b00c1efc94605ec0",
    "posterBytes": 27482,
    "posterSha256": "b172d02342cf2dc318d2daed43883d2210c30fa3f78d8484d08d03b347b08e21",
    "preview": "../terminal-media/running-back-roads-r2-preview.mp4",
    "previewBytes": 619530,
    "previewSha256": "fc8e06788281ebc6442a2291b36631550527df3f1ea03edb5cc42f6df23a8f44"
  }),
  Object.freeze({
    "id": "memory-palace-r88",
    "title": "Memory Palace",
    "kind": "Music video",
    "state": "screening",
    "media": "../terminal-media/memory-palace-r88.mp4",
    "poster": "../terminal-media/memory-palace-r88.webp",
    "description": "K and Iona find an old rhythm in a laundromat. An under-construction screening cut from Defied Stars.",
    "runtimeSeconds": 166.4,
    "chronology": null,
    "comicHref": "../#/comic",
    "revision": "R8.8",
    "screeningEvidence": "creator-authorized-screening-2026-12-31-memory-palace",
    "mediaBytes": 61122734,
    "mediaSha256": "38d3b43bd2e088d202661a18aa67778268825c3e88d1684af0fded758b1e6e81",
    "posterBytes": 36660,
    "posterSha256": "5b27ce0cb3eb62abb10e705df77958c95a253446fa24f8b283ca6a89e117ec66",
    "preview": "../terminal-media/memory-palace-r88-preview.mp4",
    "previewBytes": 617343,
    "previewSha256": "fe5ebfa96f2f7f317a4402e13675f03deb98b684277d77bd99e3616aed6150f7"
  }),
  Object.freeze({
      "id": "agamemnon-ionas-revenge-r46",
      "title": "Agamemnon — Iona’s Revenge",
      "kind": "Music video",
      "state": "screening",
      "media": "../terminal-media/agamemnon-ionas-revenge-r46.mp4",
      "poster": "../terminal-media/agamemnon-ionas-revenge-r46.webp",
      "description": "Creator-authorized under-construction R46 screening cut of Iona’s Revenge.",
      "runtimeSeconds": 162.291667,
      "chronology": null,
      "comicHref": "../#/comic",
      "revision": "R46",
      "screeningEvidence": "creator-authorized-screening-2027-01-01-agamemnon-r46",
      "mediaBytes": 44517917,
      "mediaSha256": "040b6f7d9d11d158baf20856e033f8372bcfa06493dff14827070ac54c4f7c07",
      "posterBytes": 27164,
      "posterSha256": "9c7e38838cc5320c0eb0d460aff7a3eec504848f206241af9fb848bc6ad15220",
      "preview": "../terminal-media/agamemnon-ionas-revenge-r46-preview.mp4",
      "previewBytes": 601525,
      "previewSha256": "6ef332950d6a576ccb5c583f3aa7fe0b707435298710883f8ca61095f521559b"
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
