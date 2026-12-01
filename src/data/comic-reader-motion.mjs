/** Candidate inventory is not a placement approval. Coordinates are native page pixels.
 * Keep the printed page static until source framing, lettering protection and visual
 * comparisons are verified against this exact edition. No inferred geometry. */
const revision = 'ixiv-continuity-4e12f1604711';
export const motionCandidates = Object.freeze({
  24: { title: 'Sector 4 impact', file: 'reader-motion/sector-4-crash.mp4', hold: 'Measure exact crash artwork rectangle; preserve page 25.' },
  88: { title: 'Volume II animation', file: 'reader-motion/volume-ii.mp4', hold: '112-second multi-scene film; not a single-panel replacement.' },
  107: { title: 'Impact: burning wreck', file: 'approved-animations/01-impact.mp4', hold: 'Verify source alignment and lettering.' },
  138: { title: 'One Step: boot landing', file: 'approved-animations/02-one-step.mp4', hold: 'Alternate layout; verify continuity and framing.' },
  140: { title: 'After the Flash: roof collapse', file: 'approved-animations/03-after-the-flash.mp4', hold: 'Measure lower artwork panel only.' },
});
// A reviewed entry must contain rect, sourceSize, pageSize, protectedRects and evidence.
// No entries have passed the exact-edition visual review yet.
const reviewed = Object.freeze({});
export function validPlacement(p) {
  if (!p || !p.evidence || !Array.isArray(p.pageSize) || !Array.isArray(p.sourceSize) ||
      p.pageSize.length!==2 || p.sourceSize.length!==2 ||
      ![...p.pageSize,...p.sourceSize].every(n=>Number.isInteger(n)&&n>0) ||
      !Array.isArray(p.protectedRects)) return false;
  const [w,h]=p.pageSize, [sw,sh]=p.sourceSize;
  const bounded=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isInteger)&&
    r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=w&&r[1]+r[3]<=h;
  return bounded(p.rect)&&p.protectedRects.every(bounded)&&
    Math.abs(p.rect[2]-p.rect[3]*sw/sh)<=1;
}
export function getComicReaderMotion(edition, contentRevision, page) {
  if (edition !== 'ixiv' || contentRevision !== revision || !Number.isInteger(page) ||
      !Object.hasOwn(reviewed,page) || !Object.hasOwn(motionCandidates,page)) return undefined;
  const p=reviewed[page];
  return validPlacement(p)?{...motionCandidates[page],...p}:undefined;
}
