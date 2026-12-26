# Search editor

Mode: Operate. Scope: index.html, styles.css, app.js, poster.mjs.
Current main editor, promoted from `/v2/` by explicit owner request.
`v2/index.html` is redirect-only. The former manual editor is removed from
the published implementation; no alternate archive route is provided.
Earlier prototype-stage statements below are historical development notes.

## Direction contract

THESIS: four fields fill the existing poster automatically; no manual image work.

OWN-WORLD: inherit the original blue artwork, charcoal controls, pale download
button and supplied poster fonts. Inputs now share the download button's pale
pill shape, charcoal text and hover fill. Labels use uppercase Druk at 20px;
editable text keeps readable 16px system type.
The form opens with a centered two-line Druk greeting:
«HYPEWAVE ПОЗДРАВЛЯЕТ» / «АНАЛ.ОТДЕЛ С НОВЫМ ГОДОМ!».

STORY: enter a nickname, search and select three games, check the poster, download.
Search leaves the device; nickname and the separate local draft do not.

FIRST VIEWPORT: a compact form above the poster, with a full-width name field
and three game fields in one row on desktop, stacked on mobile. Search results
contain a thumbnail, title and release year. Poster below; download directly
after it. Signature interaction: choosing a result fills its cover and wrapped
title together without touching the poster.

FORM: seed: none (pinned). User: «оставить только поля с выбором игры по названию
через поиск (обложка должна подтянуться) и написанием имени пользователя».
No upload, crop settings, navigation or extra persistent actions. Search failure
offers retry; games without covers are identified rather than silently substituted.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Finish evidence

Independent review: **ship local prototype**. No material implementation blockers;
requested scoped `/v2/` documentation added to DESIGN.md without replacing the
original system. Detector: no findings. Tests: 17 passed. Browser: real search,
mouse/keyboard selection, PNG download, draft restoration and failure recovery
checked; desktop/mobile/landscape inspected without horizontal overflow.
Existing rasters reused; runtime IGDB imagery recorded in assets/PROVENANCE.md.
Public testing route: `/v2/`, authorized separately by the owner. Worker global quota protection and physical-device/screen-reader
verification remain outside this prototype's tested scope.

Pill-field refinement: reviewed desktop/mobile/open-search states. Final scoped
review approved the change after placeholder contrast was corrected to #555
on #ccc hover (4.64:1). Arial input text and the documented 20px Druk label
step are intentional detector notices. No search/render behavior changed.

Labels now read «ПЕРВАЯ ИГРА», «ВТОРАЯ ИГРА», «ТРЕТЬЯ ИГРА».
Nickname fit uses a stable cap-body reference, not the height of Й/Ё accents.
Browser regression: ГРАФЕНСКИ and ГРАФЕНСКИЙ both use 145px in both renderers;
width overflow and exceptional stacked marks still fit within the header.

Caption spacing correction: use only the nickname ink overlapping the caption's
horizontal range. In ГРАФЕНСКИ / ГРАФЕНСКИЙ the caption now stays at the same
height; the far-right Й no longer lifts it. Leading Й/Ё and combining accents
under the caption retain collision clearance. Full nickname ink still controls
the original inline hit target, not the interline gap.

Publishing request: remove the visible IGDB/privacy footer line and push the
prototype for live testing, leaving the original route in place. Source remains
documented in assets/PROVENANCE.md. Header-spacing review passed; 22 tests pass.

Later cleanup: successful cover loads no longer show confirmation/year text.
Loading and error states remain; status slots retain their height to avoid
layout shifts. The existing logo is centered horizontally on the canvas
(x1018.36, y1235, 69.28×84.23), in both renderers. No logo asset was changed.

## Main-route promotion

The owner authorized publication, making the search editor primary and removing
access to the former editor on the active site. Root entries now contain only
the search implementation; legacy HTML/JS/CSS are removed rather than archived.
`/v2/` redirects to the root, and its old app/styles/renderer bundles are deleted.
The existing draft key is retained. Root asset paths and local proxy were
updated; entrypoint query versions avoid stale legacy CSS/JS after deployment.
Public Git history is not rewritten. Main-route, redirect, missing-bundle and
asset tests are part of tests/deployment.test.mjs.

Release review: no material blockers; 26/26 tests passed. Desktop and mobile
captures confirmed the preserved UI. Inherited detector notices about Arial,
the scoped 20px labels and #555 placeholder are intentional. Existing caches,
open tabs and public Git history cannot be retroactively revoked.

Footer addition: repeat the original logo below the PNG hint as a centered,
keyboard-accessible link to https://t.me/hypewave, opening a new tab. Preserve
the canvas logo and export; reuse the supplied asset without generating imagery.

Latest logo alignment: the poster logo now sits at x40, aligned with the first
card's left edge, retaining y1235 and 69.28×84.23. The separate HTML Telegram
logo below the PNG hint remains centered and unchanged.
