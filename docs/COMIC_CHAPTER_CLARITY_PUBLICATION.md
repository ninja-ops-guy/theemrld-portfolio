# Chapter One Clarity R2 publication

This change replaces the public 50-page Chapter One inside the combined
Volumes I–XIV reader with the composed 91-page Clarity R2 chapter. The combined
edition grows from 511 to 552 pages. It keeps the existing I–XIV scope and final
five-page coda. The Chorus and later unpublished volumes are outside this release.

## Source identities

- Registered predecessor: `ixiv-chapter-one-3d5b57a3fa4b`.
- Predecessor media: `75ffc33b7ba62c8a2f292ab110eb1383a934828e`.
- Frozen 91-page chapter: SHA-256
  `61a1d4c397a2ea7904536da2e303687215cd620739767e5d1379180826e06b1d`,
  171,407,926 bytes.
- The public derivative changes only the native page 2 status label from
  `PRIVATE EDITION` to `PUBLIC EDITION`. The original source is retained.
- New publisher identity: `ixiv-chapter-clarity-61a1d4c397a2`.
- New bookmark and soundtrack revision: `ixiv-chapter-clarity-r2-20261213`.

The complete master, source ZIP and every image have their own exact identities
in the new release manifest. The release ID refers to the frozen chapter source;
it is not a claim that the combined master has the same hash.

## Page and navigation changes

| Content | Published predecessor | New combined reader |
| --- | --- | --- |
| Collection front matter | 1–4 | 1–4, with current index numbers |
| Chapter One | 5–54 | 5–95 |
| Remaining I–XIV pages | 55–511 | 96–552, in the same order |
| Iona interlude end | 144 | 185; next target 186 |
| Later collection index | 222 | 263; current later-volume targets |
| Closing coda | 507–511 | 548–552 |

The chapter's 16 bookmarks and 101 internal links become the reader's chapter
scene entries and hotspots. Split-page bookmarks land on the first page holding
the original source content. The former separate credits and contents pages
both resolve to the combined chapter credits/contents page. Older supported
bookmark tables are composed through the immediate predecessor migration.
Unversioned shared URLs retain their literal page number, as before.

The 457 later pages retain their sequence. Of these, 455 retain the exact
registered image bytes and dimensions. The two exceptions contain printed page
navigation: the Iona interlude footer and the later collection index. The new
manifest validator rejects a changed image on any other later page. It also
requires the exact predecessor, original chapter identity, replacement range,
552-page inventory and final coda destination.

## Soundtrack continuity

Every retained source page keeps its existing Defied Stars track URL at all of
its split destinations. New pages between two retained pages inherit a cue only
when both neighboring pages use the same track. Insertions at track transitions
are quiet. No additional songs or third-party music are introduced.

The newly quiet combined pages are 7, 8, 37, 40, 41, 59, 60, 67, 73 and 78.
Existing quiet pages follow their source pages, including the coda at 548–552.
Two formerly separated title-track stretches become adjacent after the chapter
reorder and are represented as one range. There are 83 combined-edition Guided
cue ranges and 33 optional-track ranges. The migration checks the exact Guided
URL and optional track set at every retained destination.
The four immediate escape cues move with their source pages to 97, 98, 100 and
101, preserving their transition behavior before the normal 30-second minimum.

## Verification and publication

The existing publisher, source upload, immutable-media staging, exact manifest
binding, candidate qualification and Pages verification process is retained.
The new pagination test rejects wrong chapter identity, an unknown replacement
label, altered later narrative artwork, reordered or truncated coda pages and
unknown release identities.

Browser qualification adds the public chapter contents, all three inserted
full-page images, chapter boundary, updated navigation pages, saved-progress
migration from two earlier revisions, and literal shared-URL behavior. Desktop
Chromium and phone-emulated Chromium/WebKit results are not physical-device
acceptance. Successful local preparation alone does not establish publication.
