// Only short, separately approved and hash-bound local clips are used in Gallery.
// Missing metadata is a normal poster-only card; partially supplied metadata is invalid.
export const MAX_PREVIEW_BYTES = 4 * 1024 * 1024;
export function previewBinding(film) {
  const fields = ['preview','previewBytes','previewSha256'];
  if (!fields.some(key=>Object.hasOwn(film,key))) return null;
  const url = film.preview, bytes = film.previewBytes, sha256 = film.previewSha256;
  if (typeof film.id !== 'string' || !/^[a-z0-9-]+$/.test(film.id) ||
      url !== '../terminal-media/'+film.id+'-preview.mp4' ||
      !Number.isSafeInteger(bytes) || bytes<=0 || bytes>MAX_PREVIEW_BYTES ||
      typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(sha256) ||
      url===film.media) throw Error('Invalid screening preview binding');
  return {url,bytes,sha256};
}
