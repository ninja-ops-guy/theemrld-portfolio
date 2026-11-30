/** Edition-pinned opt-in extras. No page art or pagination is replaced. */
const revision = 'ixiv-continuity-4e12f1604711';
const entries = {
  24: { title: 'Sector 4 impact', detail: 'The impact only. The next page reveals who finds K.', file: 'reader-motion/sector-4-crash.mp4' },
  88: { title: 'Volume II animation', detail: 'Optional extra after the end of Volume II. 1 min 52 sec.', file: 'reader-motion/volume-ii.mp4' },
  107: { title: 'Impact: burning wreck', detail: 'Watch the approved motion cut for this page.', file: 'approved-animations/01-impact.mp4' },
  138: { title: 'One Step: boot landing', detail: 'An alternate motion study for the boot beat. The printed panel sequence stays unchanged.', file: 'approved-animations/02-one-step.mp4' },
  140: { title: 'After the Flash: roof collapse', detail: 'Motion study of the lower panel only.', file: 'approved-animations/03-after-the-flash.mp4' },
};
export function getComicReaderMotion(edition, contentRevision, page) {
  return edition === 'ixiv' && contentRevision === revision
    && Number.isInteger(page) && Object.hasOwn(entries,page) ? entries[page] : undefined;
}
