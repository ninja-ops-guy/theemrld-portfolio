// Presentation only: no storage, media, external calls or gate mutation.
// The CSS finite animation still clears if this module cannot run.
export function watchFlightBoot(doc = document, win = window) {
  const boot = doc.querySelector('.flight-boot');
  if (!boot) return null;
  let done = false;
  let fallback = null;
  const hide = () => {
    if (done) return;
    done = true;
    boot.dataset.dismissed = 'true';
    doc.removeEventListener('pointerdown', hide, true);
    doc.removeEventListener('focusin', hide, true);
    doc.removeEventListener('keydown', key, true);
    boot.removeEventListener('animationend', ended);
    win.removeEventListener('pagehide', hide);
    if (fallback !== null) win.clearTimeout(fallback);
  };
  const key = event => { if (event.key === 'Escape') hide(); };
  const ended = event => { if (event.target === boot && event.animationName === 'flight-handoff') hide(); };
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    hide();
    return hide;
  }
  doc.addEventListener('pointerdown', hide, true);
  doc.addEventListener('focusin', hide, true);
  doc.addEventListener('keydown', key, true);
  boot.addEventListener('animationend', ended);
  win.addEventListener('pagehide', hide);
  fallback = win.setTimeout(hide, 2700);
  return hide;
}
if (typeof document !== 'undefined' && typeof window !== 'undefined') watchFlightBoot();
