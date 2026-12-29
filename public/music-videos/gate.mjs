// Casual client-side passcode only. This cannot enforce access to static site files.
// Digest is used to avoid displaying the phrase as plain text in the page source.
const ACCESS_DIGEST = 'f616d86c45e0a3ad47db4263743d97518d19060f1e6751fb8b23a6d42babff1c';
export const SESSION_KEY = 'k-terminal:screening-room:v1';
const GRANTED = 'granted';
export async function matchesPasscode(value, cryptoApi = globalThis.crypto) {
  if (typeof value !== 'string' || !value || value.length > 128 || !cryptoApi?.subtle) return false;
  try {
    const digest = await cryptoApi.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('') === ACCESS_DIGEST;
  } catch { return false; }
}
export function readGrant(getStorage = () => globalThis.sessionStorage) {
  try { return getStorage().getItem(SESSION_KEY) === GRANTED; }
  catch { return null; }
}
export function writeGrant(granted, getStorage = () => globalThis.sessionStorage) {
  try {
    if (granted) getStorage().setItem(SESSION_KEY, GRANTED);
    else getStorage().removeItem(SESSION_KEY);
    return true;
  } catch {
    // Storage can be disabled by browser policy. The active document still works.
    return false;
  }
}
