# PR 148 — in-panel motion review gate

Current baseline: PR #153 / c01120b3ef75c161e3e8614722e58bfc66264e19, 510 pages, revision ixiv-opening-a0f2b1be2cf4. The earlier 512-page draft is superseded. Preserve current bookmark migration, soundtrack, PDF, advisory and removal of the standalone gallery. Do not merge or deploy without owner approval.

Identical Git blob IDs in both 512-page and 510-page media commits for all six relevant pages:

- 24: 2fcfd750156c01877b05285db1fc162d270eebf0
- 25: 7bfff7e8b3f11a4fd0350c06992bd657007943ad
- 88: 2e69d53b744d258700b0a8adfb3c2232a2b9a74c
- 107: 1b8862d26f808f0282c3b3d7a6d930824051d783
- 138: a5adcefe862df996421a4540b99d57985a4c5012
- 140: 6a82f82f54cf11515f421455b471120002d2bd7b

Actual current rasters 25, 107, 138, 140 were visually inspected. Page 25 remains static. 107 is a portrait artwork rectangle above a separate caption. 138 is a boot panel with later dialogue and button inset that must not be changed. 140 is the lower collapse artwork only; both captions and upper portrait must remain intact. Page 24 binary retrieval returned no bytes. Earlier 312- and 316-page proofs have the matching four-panel crash sequence (printed folio 20, PDF p22); the original five-second video matches the second panel but the crash sound effect disappears after the initial frame. Earlier proof geometry is useful for review only; not evidence of current raster identity. No placement is activated before exact-edition artwork and video alignment is verified. Full Volume II is multi-scene and held. No regenerated videos. Browser and iPhone acceptance remain open.

## December 1 follow-up

Hosted preflight, build and full collection acceptance succeeded for the previous draft head (runs 46571323738, 46571323857 and 46571323802). The acceptance artifact receipt reports no physical device testing; it does not exercise gated placements. The current p24 fetch remains empty.

- p107: MP4 coded size 480×720; visually estimated printed artwork 1656×2228. Not a direct aspect match.
- p138: MP4 coded size 480×840; visually estimated printed artwork 1656×1272. Not a direct aspect match.
- p140: MP4 coded size 480×270; visually estimated printed artwork 1656×1192. Not a direct aspect match.

The branch-only, self-contained [alignment review](reader-motion-alignment-review.html) embeds the original retrieved 510-page rasters and historical viewing copies. Actual page bytes for 107, 138 and 140 independently matched their Git blob identities. It provides both contain-fit and full-page registration diagnostics, with unmodified side-by-side static references. Rectangles are provisional visual estimates, not pixel measurements. The production placement gate remains closed. No visual runtime result is claimed for this diagnostic.
