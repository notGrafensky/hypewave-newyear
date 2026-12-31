# Asset provenance

All artwork exported from the user's open Figma document, selected frame
`4875:12865` («ИТОГ ГОДА ВЫБОР ЧЕЛОВЕКА»). No generated artwork.

- `background.png`: exact alpha composition, in order, of exported nodes
  `4875:12866`, `4875:12868`, `4875:12870`. Figma clips these exports to the
  2106 × 1350 parent frame. ImageMagick over-compositing; no recolouring.
- `figma/4875-12917.png`: original white logo, node `4875:12917`.
- Other `figma/*.png`: original reference exports and original cover fill
  `ab1a21f1e7b68e850c9a3df500e95c2415daf781`; not runtime dependencies.
  Updated reference frame exported again after user's Figma revision.
  Additional original fills `71d4955743ef33c5a761fbe84f23a9bb3312982d`
  (node `4875:12911`) and `59eeb6b44566b2ee4953e21ca30b143f1165a9c9`
  (node `4875:12915`) exported for fidelity testing only.
- Fonts in project root: supplied by user; licensing not verified.

Runtime images uploaded by users stay in their browser's IndexedDB.

The search editor, promoted from `/v2/` to the root, reuses the supplied artwork and fonts.
`catalog.json` is a selection of IGDB metadata retrieved via `scripts/catalog.mjs`.
`games-2026.json` and `games-popular.json` are local search indexes from the
[IGDB API](https://api-docs.igdb.com/) via `scripts/year.mjs`. Each row contains
the IGDB game ID, name and optional image ID; earlier releases also include year.
Thumbnails and original covers come from the fixed `images.igdb.com` CDN,
with the Cloudflare Worker as a fallback for original covers. Cover
IDs are retained in the local draft; these images are not bundled in Git.
The visible footer attribution was removed at the owner's request; the source
is documented here. API access does not transfer image rights; provider terms
and rightsholder permissions apply.
