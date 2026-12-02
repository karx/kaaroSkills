---
name: share-card
description: Build a private, client-side shareable PNG snapshot (SVG to canvas to PNG) with a static link preview, opt-in fields and a signature. Use when a page lets people share their own results.
version: 1.0.0
allowed-tools: Read, Write, Edit, Glob, Bash
argument-hint: "[page or feature that needs a share card]"
scope: global
platforms:
  - claude-code
  - grok
---

# share-card

Let a visitor turn their own results into an image they send themselves, without the page ever uploading, storing or putting their data in a URL. Generalised from kaaroTaken's "Pass it on" composer (PR #4, `src/share/*`, `src/ui/share-card.js`). Works best alongside the `kaaro-design` skill (the look) and `web-seo` (the OG/meta side); neither is required to use it.

## 1. Two different things (keep the words apart)

| | **Link preview** | **Snapshot** |
|---|---|---|
| What | The image chat apps unfurl when the link is pasted (`og:image`) | A PNG of *this visitor's* results |
| Made | At build time, by you | In the visitor's tab, on demand |
| Content | Static and generic: identical for everyone | Personal: only what the visitor switched on |
| Where it lives | A file on your site, absolute URL in `og:*`/`twitter:*` | A `Blob` in memory, then the visitor's share sheet or downloads folder |
| Never | Contains or varies by visitor data | Is uploaded, stored, or encoded in a URL |

Name them differently in the UI, code comments and tests ("link preview" / "snapshot"); in copy, never call both "card". (kaaroTaken's file names still say `card-*` for history; the user-facing words are the two above.)

The shared link is always the bare, generic URL: no query string, no `?from=`, no hash payload. Inbound personal params are ignored, not echoed.

## 2. Pipeline (all client-side, no libraries)

```
profile ─► availableFields ─► checklist (switches, signature)
                                  │ every change, debounced ~90ms
                                  ▼
       selectFields ─► buildSvg (pure) ─► svgToPNG ─► Blob ─► preview <img> + Save / Share
```

- **Pure assembler** (`card-fields.js`): list of fields `{id, label, hint, defaultOn, read(profile)}`; `read` returns `''` when unavailable and that field is then not offered. No DOM, runs under `node --test`.
- **Pure renderer** (`card-svg.js`): data in, SVG string out. Fixed size 1200 × 630 (the OG size). Presentation attributes, not `style=""`. Every string that came from the browser or the visitor goes through `esc()` (escape `& < > " '`). Colours are the `kaaro-design` tokens, mirrored in the module and guarded by a drift test.
- **Fonts**: an SVG drawn through `<img>` cannot load anything, not even same-origin fonts. Fetch your own woff2 files (allowed by `font-src 'self'`/`connect-src 'self'`), base64 them and inline as `data:` `@font-face` inside the SVG's `<style>`; cache in memory; fall back to a same-width system font (Courier New for a mono design) so layout survives failure.
- **Rasterise** (`svg-to-png.js`): SVG text → `data:` URL (`encodeURIComponent`) → `Image` → `await img.decode()` → `canvas.drawImage` (draw twice: the first draw warms data-URL fonts in Safari-like engines) → `canvas.toBlob('image/png')`. Scale `max(2, ceil(devicePixelRatio))`, capped at 3 (2400 × 1260 on most screens). Prefer this over `html2canvas`/screenshots: deterministic, no dependency, vector-sharp.
- **Delivery**: `navigator.share({files:[file], title, text, url})` when `navigator.canShare({files})`; otherwise `<a download>` with an object URL (revoke it after a second). Treat `AbortError` as "cancelled", not failure. Hide Share where Web Share doesn't exist; keep Save PNG and Copy link always.
- **Preview = export.** The on-page `<img>` shows the exact Blob that Save and Share hand over, so what you see is what leaves. Ignore out-of-date renders (a run counter) and revoke old object URLs.

Reference code to port from (not duplicated here): `karx/kaaroTaken` `src/share/{card-fields,card-svg,fonts,svg-to-png}.js`, `src/ui/share-card.js`, `tests/card.test.mjs`. The original rasteriser is `karx/kaaroSessions` `experience/client-core.mjs` (`svgToPNG`, `downloadCard`, `shareCard`; see its `RFC-share-cards.md`). A short skeleton and the layout rules are in [`references/pipeline.md`](references/pipeline.md).

## 3. Opt-in signal checklist (safe minimal defaults)

Every detail that could identify the visitor is a switch, and **starts off**. Procedure for a new project:

1. **List every field you could print.** For each, write the value it would show and one plain sentence of what it reveals (`hint`, shown next to the switch).
2. **Coarsen before offering.** Offer the least identifying form: a count not a list (fonts: "41 of 66"), a class not a model, "Chrome 156 on Windows" not the User-Agent, UTC offset not a place, 16 of 64 characters of a hash. Never raw IDs, IPs, precise location, or free text from the page.
3. **Defaults.** The headline result is always on and is not a switch. At most one low-risk line starts on (kaaroTaken: Browser and OS). Everything else is off until the visitor turns it on. Provide "Show all" / "Hide all".
4. **Not available means not offered.** A field the browser didn't expose isn't rendered as a switch or as a blank row.
5. **Real removal.** An off field is absent from the SVG and PNG: not blurred, not covered, not in `<title>`/`aria-label`/alt text, not in metadata. Show only a count of what's withheld and one redaction bar, never which fields.
6. **Headline numbers don't move.** If the headline is computed from everything (an estimate, a score), don't recompute it from the visible lines: the number would then measure what was hidden. Say so on the image ("the estimate covers everything, including N withheld").
7. **Real switches.** `<input type="checkbox">` inside a `<label>`: Space, Tab, label click and screen readers work; 44px targets (`kaaro-design`).
8. **Attach is optional.** Share sends the link alone when "Attach my snapshot" is off or files can't be shared.

## 4. Signature

An optional name (kaaroTaken: max 22 characters) printed under a small "SIGNED" label (README: "SIGNED — name").

- `cleanSignature()`: `normalize('NFC')`; line breaks → spaces; strip control, soft-hyphen, zero-width, bidi-override and isolate characters (`\u0000-\u001f \u007f-\u009f \u00ad \u200b-\u200f \u2028-\u202e \u2060-\u206f \ufeff`); drop `< > " \``; collapse spaces; cap length; trim.
- The SVG builder cleans and caps it **again** and escapes it (defence in depth; the width is computed for a monospaced font, so the cap is also a layout guarantee).
- It exists only in the input and the PNG. Not in the link, not in any request, not in storage, not in the share text, not in `og:*`, not in `alt`/`title` text of the page beyond the visitor's own preview.
- Never put a name in the URL (`?from=Name`): kaaroTaken removed exactly that and now ignores inbound `?from=`.

## 5. Static link preview (OG)

- One generic image per page, 1200 × 630, JPEG ≤ ~150 KB or PNG ≤ 300 KB, absolute same-site URL, with `og:image:width/height/alt` and `twitter:card=summary_large_image` (full tag set in the `web-seo` skill).
- Render it with the same renderer or a local Chrome (kaaroTaken: `tools/og.html` + `tools/render-assets.mjs`), commit the output, and re-render when the design changes.
- A page that opts out of indexing (`noindex`) still wants OG tags so shared links unfurl.
- The share text and `title` are generic, written once. They contain no visitor data.

## 6. Privacy and CSP

`default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; …` is enough: the image is built from same-origin fonts, a `data:` SVG and a `blob:` PNG. No new origin, no upload endpoint, no analytics event on Share. No cookies, `localStorage`, `sessionStorage`, IndexedDB or service worker for any of this (remember the checklist state in memory only).

## 7. Look

Use the `kaaro-design` language on the image too: black canvas, 1px lines, sharp rectangles, mono type, amber labels, yellow values, red only for exposure/stamp, orange only for the brand/action mark. Layout is a left verdict column and a right field list with a dashed divider; a header and footer bar in `--k-panel`. Footer says what happened: "Made in the visitor's own browser. Nothing was uploaded." Verify every value fits (monospaced width = font-size × 0.6: 15px → 9px per char, 20px bold → 12px) and wrap or truncate with `…` at a hard cap.

## 8. Test checklist

Full list with assertions in [`references/test-checklist.md`](references/test-checklist.md). Minimum: unit tests for field filtering, escaping, fit and token drift; and a headless-Chrome smoke test asserting no storage, no cookies, no cross-origin or personal-data requests, and a bare link.

## Provenance

New skill, generalised from `karx/kaaroTaken` (`feat/share-card-png` / PR #4, README "The snapshot (share)") and the SVG→PNG path in `karx/kaaroSessions`. Nothing is copied wholesale; read those files for the working implementation.
