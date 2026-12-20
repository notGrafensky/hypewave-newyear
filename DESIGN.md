---
name: "Игры года"
description: "Search-driven three-game poster editor based on the user's pinned Figma template."
colors:
  page: "#1e1e1e"
  text: "#f3f3f3"
  muted: "#b8b8b8"
  line: "#626262"
  frame: "#f3f0e6"
  white: "#fff"
  action: "#eee"
  action-hover: "#ccc"
  panel: "#282828"
  secondary-hover: "#383838"
  icon-surface: "#1e1e1ee6"
  icon-border: "#ffffff80"
  icon-hover: "#454545"
  selection: "#e2e2e2"
  shadow: "#0006"
  poster-shadow: "#0008"
  poster-contact-shadow: "#0005"
  backdrop: "#000a"
typography:
  display:
    fontFamily: "Druk, sans-serif"
    fontSize: "145px"
    fontWeight: 900
    letterSpacing: "0px"
  poster-kicker:
    fontFamily: "Druk, sans-serif"
    fontSize: "55px"
    fontWeight: 900
    letterSpacing: "0px"
  poster-title:
    fontFamily: "Gilroy, sans-serif"
    fontSize: "60px"
    fontWeight: 900
    lineHeight: "60px"
    letterSpacing: "1.2px"
  title:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: "16px"
    fontWeight: 700
  body:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  notice:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
  helper:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: "14px"
    fontWeight: 600
rounded:
  inline: "2px"
  select: "4px"
  control: "5px"
  download: "999px"
  panel: "8px"
  poster-cover: "12.75px"
  poster-card: "18px"
  circle: "50%"
spacing:
  field-gap: "8px"
  button-gap: "9px"
  poster-inner-gap: "12px"
  card-horizontal: "13px"
  card-vertical: "15px"
  tools-section: "16px"
  poster-card-gap: "24px"
  page-horizontal: "28px"
  page-bottom: "32px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.page}"
    typography: "{typography.button}"
    rounded: "{rounded.download}"
    padding: "14px 28px"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.action}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "12px 22px"
  button-secondary-hover:
    backgroundColor: "{colors.secondary-hover}"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    padding: "12px 4px"
  cover-add:
    backgroundColor: "transparent"
    textColor: "{colors.white}"
    rounded: "{rounded.circle}"
    size: "108px"
  cover-add-backing:
    backgroundColor: "{colors.icon-surface}"
    rounded: "{rounded.circle}"
    size: "96px"
  cover-add-backing-hover:
    backgroundColor: "{colors.icon-hover}"
  input-inline:
    backgroundColor: "transparent"
    textColor: "transparent"
    rounded: "{rounded.inline}"
    padding: "0"
    width: "100%"
    height: "100%"
  input-inline-focus:
    backgroundColor: "{colors.page}"
    textColor: "{colors.white}"
  input-title-focus:
    backgroundColor: "{colors.frame}"
    textColor: "{colors.page}"
    typography: "{typography.poster-title}"
    padding: "2px"
  cover-tools:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "16px 20px"
    width: "min(280px, calc(100vw - 24px))"
  input-select:
    backgroundColor: "{colors.page}"
    textColor: "{colors.action}"
    rounded: "{rounded.select}"
    padding: "10px"
    width: "100%"
  poster-card:
    backgroundColor: "{colors.frame}"
    rounded: "{rounded.poster-card}"
    padding: "15px 13px"
    width: "654px"
    height: "969px"
---

# Design System: Игры года

## Current released surface

The search editor is now the sole implementation at `/`, using `index.html`,
`app.js`, `styles.css` and `poster.mjs`. `/v2/` only redirects to the root.
The manual inline editor has been removed from the deployed source files.
The authoritative current UI specification is **Current search editor: `/`**
below; the earlier inline specifications are historical design context only,
not an alternate available application. No typography or palette change is
introduced by promoting the route.

## Historical inline editor overview (no longer shipped)

The implemented system makes the poster itself the editor: transparent HTML fields and cover actions sit over a fixed-resolution canvas. The page extends the original blue background artwork to the viewport, with a neutral dark scrim. Visual authority remains the user's Figma frame `4875:12865`, «ИТОГ ГОДА ВЫБОР ЧЕЛОВЕКА», with an original canvas of 2106 × 1350.

The poster retains its original blue background artwork, expressive typography and warm cover frames. Surrounding controls are neutral and restrained; crop settings appear only in a contextual panel. No creative metaphor or additional brand personality has been approved.

**Key Characteristics:**
- Responsive original blue artwork surround with neutral controls.
- Heavy supplied display fonts inside the original poster artwork.
- Fixed-height cards with wrapped titles and flexible cover height.
- Inline editing and persistent cover-add/replace actions.
- Local images and immediate visual feedback.

Sources: `styles.css`, `index.html`, `app.js`, `PRODUCT.md` and `.impeccable/surfaces/editor.md`. Asset origin is recorded in `assets/PROVENANCE.md`.

## Colors

The page reuses `assets/background.png` as a fixed viewport-sized `body::before` layer with centered `cover` sizing and no tiling or distortion. A 50% `#1e1e1e` scrim preserves text/action contrast. Charcoal remains the fallback and control surface color. The layer does not intercept pointer events or enter PNG export.

### Primary
- **Action light** (`action`): download and confirmation buttons, with charcoal text.
- **Action hover** (`action-hover`): enabled primary-button hover.

### Neutral
- **Page charcoal** (`page`): outside page, loading surface, empty covers, contained-image backing and focused name field; also poster-title ink.
- **Text** (`text`): application copy, notices and dialog text.
- **Muted** (`muted`): cover-removal action and focused name placeholder.
- **Line** (`line`): contextual panel, dialog, select and secondary-button outlines.
- **Frame** (`frame`): warm poster-card surround and focused game-title field.
- **White** (`white`): poster headings, icon glyphs and default keyboard focus.
- **Panel** (`panel`): contextual crop tools.
- **Secondary hover** (`secondary-hover`): secondary-action hover.
- **Icon surface / border / hover** (`icon-surface`, `icon-border`, `icon-hover`): persistent circular cover controls.
- **Selection** (`selection`): selected-text background with charcoal text.
- **Shadow** (`shadow`): translucent black for contextual-panel elevation; poster elevation uses two soft black layers.

Errors are textual notices, not a separate red palette. The original blue poster background is a raster composition, not a flat color token. Do not replace it with a guessed CSS gradient. Incidental scrollbar and inline hover-border colors remain in `styles.css`.

## Typography

**Display Font:** Druk (`heavy-900-fa32ff170e.otf`), weight 900, sans-serif fallback.
**Game Title Font:** Gilroy (`Gilroy-Heavy.ttf`), weight 900, sans-serif fallback.
**Body Font:** Arial, Helvetica, sans-serif.

Druk is the local CSS family alias for the supplied heavy OTF, not an additional dependency. Both fonts are loaded locally with `font-display: swap`; font synthesis is disabled.

### Hierarchy
- **Display:** uppercase poster name; nominal 145px is the maximum, fitted to 2026px width and a stable 108px cap body measured with «Н». Accents do not change that cap-body limit.
- **Poster kicker:** «ИГРЫ ГОДА ОТ» preserves its nominal 55px size and width-only fitting to 1900px; its lower ink edge follows the name's upper edge with a 10px gap.
- **Poster title:** uppercase game names at fixed size and tracking. First-line capbox is 42px; each additional line adds one full line-height. Titles wrap at spaces, or by Unicode code point for overlong unbroken words. They do not shrink or receive an ellipsis. Input remains limited to 80 characters.
- **Title:** crop-panel heading.
- **Body:** dialog explanation.
- **Label:** crop labels.
- **Notice:** visible error messages, centered with a maximum measure of 65ch.
- Utility UI uses system type; poster artwork retains supplied fonts.
- **Button:** download and dialog actions; text actions use 13px regular.

**The Font Ownership Rule.** Keep the supplied heavy OTF on poster headings and Gilroy on game titles; do not substitute system fonts in exported artwork.

Canvas text uses alphabetic baselines and Russian-locale uppercase. The entire heading is bottom-anchored to the cards: name ink ends at y = 220, exactly 20px before card tops at y = 240. The helper is `header(text, x, bottom, maxWidth, size, maxHeight = Infinity, maxInkHeight = Infinity)`; it fits width and a stable cap-body height measured with «Н», then sets baseline to `bottom - actualBoundingBoxDescent`. Name nominal size is 145, cap-body limit 108; ordinary Й/Ё and round overshoot no longer shrink the entire name.

Caption positioning uses the cap body and only the nickname ink horizontally underneath the caption, with a 10px gap. `captionAnchor` walks grapheme clusters, measures their ink bounds at shaped prefix advances, and raises the caption only for overlapping glyphs. A Й beyond the caption's right edge does not create whitespace between both complete lines; an initial Й or Ё still gets collision clearance. A separate full-ink guard reserves room for the measured 55px caption, its 10px gap and a nominal 12px canvas-top inset; exceptionally tall stacked marks can still reduce the name to avoid clipping. Both renderers use the same rule. HTML name target still follows the complete actual ink through `--name-top`, `--name-height`, `--name-size`; its input is bottom-aligned even when its minimum hit height is larger.

Title wrapping subtracts terminal tracking (1.2px) from Canvas advance width because Figma excludes terminal letter-spacing. Preserve this correction: without it, the two-line reference sample incorrectly wraps to three lines. Focused game titles use Gilroy at `max(16px, calc(60 * var(--u)))`. Mobile fields intentionally switch to readable 16px system type while exported artwork keeps supplied fonts.

## Layout

The static HTML/CSS/JavaScript application has no framework or build step. Application layout is responsive; exported poster dimensions are not. There is no side form, visible application header or navigation.

- Main is a viewport-height grid: width `min(1540px, 100%)`, minimum height `100svh`, horizontal padding28px, one `minmax(0, 1fr)` column.
- Equal outer rows `minmax(100px, 1fr)` surround the poster in row2, centering the poster itself on both viewport axes, rather than centering the poster/button stack.
- Poster aspect ratio is `2106 / 1350`, width100%, min-width0 and maximum width `max(240px, calc((100svh - 200px) * 1.56))`. The floor preserves usability in very short windows, where scrolling is permitted.
- The export footer occupies row3, aligned to its start, with a centered download button24px below the poster and padding-bottom28px. No clear action or reset dialog remains.
- At740px and below, horizontal page padding is12px and footer padding-bottom24px. Height-derived sizing remains active in landscape. Cover controls remain centered and adaptive.
- Focused mobile game fields may expand to `max(100%, 150px)` at z-index 5; the last card expands inward. All inline fields retain a 44px minimum interaction height.

### Shared poster geometry

Canvas rendering and the HTML overlay share the card geometry declared in `app.js`. `ResizeObserver` sets `--u` to rendered poster width / 2106 in CSS pixels. Overlay markup follows the card's flex-column nesting: flexible cover, fixed gap, title box. Do not substitute independent per-child offsets for that internal layout.

All coordinates below are canvas pixels, not unscaled application CSS offsets:

| Element | Geometry |
| --- | --- |
| Background | `(0, 0)`, 2106 × 1350 |
| Kicker | x = 46, ink bottom = local nickname ink/cap-body top under caption − 10; maximum width 1900, nominal size 55 |
| Name | x = 40, ink bottom = card top − 20 = 220; top is dynamic, maximum width 2026 and cap-body height 108, with separate full-header ink guard |
| Name overlay | x = 40, width 2026; measured top/height, input bottom-aligned |
| Three cards | x = `40 + i × (654 + 24)`, i = 0, 1, 2; y = 240; 654 × 969 |
| Card interior | horizontal padding 13, vertical padding 15; 628 × 939 |
| Covers | x = card x + 13, y = 255; width 628, flexible height |
| Cover/title gap | 12 |
| Title box | height = `42 + (line count - 1) × 60`; width 628 |
| White logo | Left-aligned with the first card: x = 40, y = 1235; unchanged 69.28 × 84.23 |

| Title lines | Title-box height | Cover height |
| --- | --- | --- |
| 1 | 42 | 885 |
| 2 | 102 | 825 |
| 3 | 162 | 765 |

The same formula continues for longer wrapped titles; three lines are examples, not an implemented limit. Card height remains fixed. Title top is interior top + cover height + gap; each baseline uses measured Gilroy ascent plus the fixed line step.

Browser verification of the Figma sample titles confirms one, two and three lines with the exact title-box and cover heights above.

Uploaded images default to centered `cover`. `contain` preserves the full image with charcoal backing. Horizontal and vertical position each range from 0 to 100. PNG export retains intrinsic canvas dimensions and excludes all HTML fields, plus buttons and contextual controls.

## Elevation & Depth

The poster preview uses `box-shadow: 0 20px 60px #0008, 0 4px 16px #0005` to separate it from the related page background. This elevation is CSS-only, absent from PNG export. The contextual crop panel retains `0 8px 26px #0006` and fixed positioning at z-index 20.

Primary and secondary buttons transition background over `.15s ease`. The reduced-motion media query removes all transitions. No hover lift or animated canvas effects are implemented.

## Shapes

Application controls use compact corners, contextual surfaces slightly broader corners, and the poster retains independent canvas radii. Cover plus and settings have identical dimensions: desktop hit area 108 × 108px, backing 96px, glyph viewport 66px. When both are present, their entire vertical stack is centered in the cover, with settings above plus; a lone plus is centered by itself. `layoutCoverControls()` computes equal size from available width and `(cover height − 16 − gap) / 2`, bounded between 24 and 108px. `--pair-offset = (size + gap) / 2` positions button centers symmetrically around the cover center. Backings use pseudo-elements inset 6px; the contextual close button has none. Card geometry is unchanged.

## Components

### Buttons

The only persistent action is download: pale fill, charcoal text, 48px minimum height, 180px minimum width, padding14px28px, pill radius999px and 9px content gap. The secondary retry action is transparent with a neutral outline. Cover removal remains an underlined text action inside crop tools. Disabled buttons have opacity `.45` and a wait cursor. Preserve the download icon as inline SVG.

Global keyboard focus uses a white 2px outline with 4px offset. Inline fields and upload labels have their own focus treatments.

### Inputs / Fields

Inline inputs are transparent at rest, including text and caret; the canvas provides visible text. Hover reveals a fine field boundary. Focus reveals editable text over an opaque background: charcoal/white for the name and warm frame/charcoal for game titles, with 2px outlines and 2px offsets. Game titles are textareas with 2px focused padding and vertical overflow when needed. Screen-reader labels and fieldset legends remain present even though no separate form labels are visually rendered.

Edits redraw the canvas immediately. Enter commits by blurring; Escape restores the value captured on focus and blurs. Line breaks normalize to spaces. Name input permits 48 characters; game input permits 80. Do not restore the retired shrink/ellipsis hint pattern.

Crop selects use full width, 44px minimum height and an 8px gap above. Range controls use neutral light accent and a 28px track area.

### Cards / Containers

Each poster card is a fixed-height warm frame around a flexible cover and a hug-content multiline title. It is not a standalone shell card. Empty covers are plain charcoal; the old slot numbers and upload instructions are absent.

No global clear/reset control is present. Users can replace text inline and remove individual covers from contextual tools; existing local drafts are retained.

### Cover Upload

An always-visible enlarged plus adds or replaces the image. Alone it is centered; with settings it occupies the lower half of a centered two-button stack. Desktop dimensions are 108px hit area, 96px backing and 66px glyph; sizes adapt equally on small covers. A transparent native file input overlays the label; its accessible name and tooltip change from add to replace after upload. Focus-within uses a white 2px outline with 3px offset. Hover changes only the backing. Processing dims the glyph and sets busy state.

Supported files are JPG, PNG and WebP, up to 15 MB; images exceeding 60 megapixels are rejected. Failures appear in the shared textual alert. The plus remains available after upload. Cover options appear directly above the plus on the same center axis only when an image exists. Placement recalculates after title wrapping and viewport resizing.

### Contextual Cover Tools

The ellipsis opens one floating panel for the active cover, containing fit mode, horizontal/vertical position and removal. Its width is constrained by the viewport, with 12px viewport clearance and internal scrolling for short viewports. It anchors below the trigger when space allows and clamps within available bounds.

Opening focuses the close button and updates `aria-expanded`. Closing with the close button or Escape returns focus to the trigger. Tab crossing either panel boundary closes it and returns focus; outside pointer interaction or page scrolling also closes it. Removing a cover returns focus to its upload input. No persistent crop sidebar is present.

### Poster Preview

The fixed-resolution canvas is the signature surface. A loading layer covers it until artwork and fonts load; a retry action appears on failure. Editing remains inert until initialization and draft restoration finish. Canvas alternative text updates with current names and missing covers. Save announcements are screen-reader-only; visible failures stay below the action row. Drafts and uploaded images stay local in IndexedDB.

## Do's and Don'ts

### Do:
- **Do** preserve the pinned frame's original canvas dimensions and fixed three-card geometry.
- **Do** wrap game titles at fixed size and reduce cover height using the shared layout formula.
- **Do** keep cover plus controls visible for both add and replace.
- **Do** use the supplied local fonts for their assigned poster roles.
- **Do** reuse the original background and logo assets with their recorded provenance.
- **Do** preserve accessible labels, keyboard focus, textual errors and reduced-motion behavior.

### Don't:
- **Don't** reflow the exported poster when the application viewport changes.
- **Don't** shrink or ellipsize game titles instead of wrapping.
- **Don't** include HTML editing controls in PNG export.
- **Don't** replace original artwork with approximate gradients or recreated logos.
- **Don't** treat local drafts or uploaded covers as a shared online catalog.
- **Don't** introduce invented hover, motion or selection states as if they were implemented.

## Current search editor: `/`

The search editor replaces the original inline editor on the main route.
It reuses the established artwork, typography, palette and canvas geometry.
Old UI controls and their implementation are no longer shipped. No replacement
design system or new shipping raster is introduced. `/v2/` is redirect-only.

- Four visible fields precede the poster: a full-width name field and three
  game-search fields in a desktop row. At 700px and below the game fields stack.
  Their labels are «ПЕРВАЯ ИГРА», «ВТОРАЯ ИГРА» and «ТРЕТЬЯ ИГРА».
  The page scrolls vertically when needed; the fixed-resolution poster scales
  proportionally and the application never reflows its three exported cards.
- Main width is capped at 1040px including 28px side padding; mobile padding
  is 16px. Form inputs follow the download button: pale `#eee` fill, charcoal
  text, pill radius 999px, 48px minimum height and 12px × 22px padding.
  Hover uses `#ccc`, focus uses white with the existing offset focus ring;
  placeholder text is `#555`, retaining 4.5:1 contrast on hover. Labels use the supplied Druk at 20px/24px,
  weight 900, uppercase. Editable values retain 16px/22px system text, including
  the name field, rather than inheriting the label font. Poster fonts remain unchanged.
- Search results are contextual listboxes with a cover thumbnail, game name and
  release year. A result must be selected explicitly; the first match is never
  silently accepted. Games without covers are identified and disabled.
- Selection automatically fills that title and a centered `cover` image. There
  are no upload or crop controls. Editing a selected search field clears that
  selection and cover, preventing a new query from retaining the wrong artwork.
  Successful cover loads leave no visible confirmation/year under the field;
  loading and failure messages remain available. Reserved status height avoids
  shifting the poster during image loading.
- A centered download button sits below the poster. It becomes available only
  after a nonblank name and all three selected covers are ready. Only Canvas
  pixels enter the 2106 × 1350 PNG, without form controls or attribution copy.
- Under the PNG hint, the original logo is repeated as a centered link to
  `https://t.me/hypewave`, opening a new tab. Image width is 36px with its natural
  aspect ratio; the 52×60px hit area has an 18px top gap and the existing keyboard
  focus ring. This HTML link does not change the logo inside the exported poster.
- Arrow keys and Enter select results; Escape, Tab and outside interaction close
  the list. Labels, focus rings, live statuses, empty-search messaging and retry
  actions for search/cover failures are present. No entrance animation is added;
  inherited reduced-motion behavior remains.
- Draft storage is separate: IndexedDB `games-of-the-year-v2`. Selected images
  are cached locally, up to 1600px on the longest edge. The storage name is kept
  when the route moves to the root, preserving search-editor drafts. Name and poster remain
  local; search queries and image requests use external services. The former
  IGDB/privacy footer line was removed at the owner's request; source provenance
  remains documented in `assets/PROVENANCE.md`.

Verification: rendered desktop, mobile 390px/320px and 844px landscape layouts
without horizontal overflow; live search, keyboard selection, cover retrieval,
PNG download and draft restoration checked. Empty search and connection failures
were simulated, including recovery. Browser checks do not replace physical-device
or screen-reader testing. Review disposition: **ship local prototype**, not
authorization to publish or a production-load assessment of the Worker.
