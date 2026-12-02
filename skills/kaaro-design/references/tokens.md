# kaaro design tokens

Register A values are from `karx/kaaroSessions` `experience/design-tokens.mjs`; kaaroTaken's `styles/tokens.css` is the fullest CSS rendering and adds the lines, type, space, size and motion tokens below. Contrast ratios are computed (WCAG 2.1 relative luminance) against the three surfaces. Copy the block at the end; do not rename the variables.

## Colour — Register A

| Token | Value | Role (the only thing it means) | vs `bg` | vs `panel` | vs `card` |
|---|---|---|---|---|---|
| `--k-bg` | `#000000` | page canvas | | | |
| `--k-panel` | `#080800` | panels, top bar, status bar | | | |
| `--k-card` | `#101008` | rows, cards, buttons at rest | | | |
| `--k-border` | `#1e1e00` | 1px lines (never shadows) | | | |
| `--k-border-strong` | `#3a3a14` | emphasised line, input outline (non-text) | 1.8 | 1.7 | 1.6 |
| `--k-accent` | `#ff6600` | **the** primary action / interactive; one filled per section | 7.2 | 6.8 | 6.5 |
| `--k-accent-ink` | `#000000` | text on a filled accent (7.2:1 on `--k-accent`) | | | |
| `--k-accent-tint` | `rgba(255,102,0,.12)` | hover/active wash for accent items | | | |
| `--k-label` | `#ffaa00` | amber: labels, identifiers, field names, eyebrows | 11.0 | 10.5 | 10.0 |
| `--k-data` | `#e8e000` | yellow: the key data value (what the page found, gave away, measured) | 15.1 | 14.4 | 13.7 |
| `--k-select` | `#00cccc` | cyan: focused, selected, expanded | 10.5 | 10.1 | 9.6 |
| `--k-geo` | `#00ff88` | green: live, positive, spatial | 15.7 | 15.0 | 14.2 |
| `--k-err` | `#ff5555` | red: error, failure, high exposure | 6.7 | 6.4 | 6.1 |
| `--k-body` | `#ccccaa` | primary reading text | 12.8 | 12.2 | 11.6 |
| `--k-dim-text` | `#7d8a76` | secondary text (kaaroTaken addition; passes AA) | 5.8 | 5.5 | 5.2 |
| `--k-dim` | `#445544` | inactive chrome, **non-text only** (fails as text) | 2.6 | 2.5 | 2.4 |

The kaaroSessions file defines `bg, panel, card, border, accent, label, data, select, geo, dim, body, err` (12) and treats `dim` as secondary text; kaaroTaken measured it, found it failing AA, and added `--k-dim-text`, `--k-border-strong`, `--k-accent-ink`, `--k-accent-tint`. Prefer the kaaroTaken set in new work.

Data-encoding palettes (project colours, tool-family hues in a chart) are not chrome. They live with the data that owns them, are named in one constant, and are used the same way everywhere.

## Type

| Token | Value | Use |
|---|---|---|
| `--k-font` | `'IBM Plex Mono','Courier New',ui-monospace,monospace` | everything by default (self-hosted woff2, 400/600/700, `font-display: swap`) |
| `--k-sans` | `"Inter","Segoe UI Variable","Segoe UI",system-ui,-apple-system,Roboto,"Noto Sans",sans-serif` | long-form reading, where a project uses it (system stack only; never load Inter from a CDN) |
| `--k-fs-xs` | 11px | eyebrows, panel titles, captions (uppercase, tracked) |
| `--k-fs-sm` / `md` / `lg` / `xl` / `2xl` | 13 / 14 / 16 / 20 / 28px | UI, body, lede, subheads, section titles |
| `--k-fs-display` | `clamp(40px, 7.4vw, 104px)` | one hero headline |
| `--k-track-caps` | `0.12em` | tracking for uppercase eyebrows |
| `--k-measure` | `64ch` | max line length for prose |

## Space, size, motion

| Token | Value |
|---|---|
| `--k-s1 … s6`, `--k-s8` | 4, 8, 12, 16, 20, 24, 32px (there is no `s7`) |
| `--k-s10 … s32` | 40, 48, 64, 96, 128px (`s10,s12,s16,s24,s32`) |
| `--k-tap` | 44px — minimum interactive size |
| `--k-hud` | 48px — top-level / HUD controls |
| `--k-topbar` | 36px (kaaroSessions' top bar is 28px, status bar 18px; terminal-dense views only) |
| `--k-max` | 1240px page width |
| `--k-fast` | 150ms; `--k-ease: cubic-bezier(.2,.7,.1,1)` |

## Copy-paste root block

```css
:root {
  --k-bg:#000000; --k-panel:#080800; --k-card:#101008;
  --k-border:#1e1e00; --k-border-strong:#3a3a14;
  --k-accent:#ff6600; --k-accent-ink:#000000; --k-accent-tint:rgba(255,102,0,.12);
  --k-label:#ffaa00; --k-data:#e8e000; --k-select:#00cccc; --k-geo:#00ff88; --k-err:#ff5555;
  --k-body:#ccccaa; --k-dim-text:#7d8a76; --k-dim:#445544;
  --k-font:'IBM Plex Mono','Courier New',ui-monospace,monospace;
  --k-fs-xs:11px; --k-fs-sm:13px; --k-fs-md:14px; --k-fs-lg:16px; --k-fs-xl:20px;
  --k-track-caps:.12em;
  --k-s1:4px; --k-s2:8px; --k-s3:12px; --k-s4:16px; --k-s5:20px; --k-s6:24px; --k-s8:32px;
  --k-tap:44px; --k-hud:48px; --k-fast:150ms;
  color-scheme: dark;
}
*,*::before,*::after { border-radius: 0 !important; }
:where(button,a,input,select,textarea,[tabindex],[role=button]):focus-visible {
  outline: 2px solid var(--k-select); outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) { *,*::before,*::after { animation: none !important; transition: none !important; } }
```

The focus ring colour is a project choice: kaaroTaken uses cyan (selection = focus), kaaroFireworks uses its accent. Pick one per project and keep it.

## Fireworks variant (same language, warmer)

`karx/kaaroFireworks` `css/hud.css` ("UI 2026") keeps radius 0, 4px rhythm, 44/48px targets, 2px focus and one filled accent per surface, but swaps in a warm palette under `--kf-*` names:

| Token | Value | Role |
|---|---|---|
| `--kf-ink` | `#0a0806` | page |
| `--kf-surface` / `-strong` | `rgba(14,11,9,.82)` / `rgba(11,9,7,.95)` | HUD buttons, cards / panels |
| `--kf-line` / `-strong` | `rgba(255,232,196,.14)` / `.32` | 1px lines |
| `--kf-text`, `-2`, `-3` | `#fbf5ea`, 72%, 48% | text tiers |
| `--kf-accent` (+ `-ink`, `-tint`) | `#ffb53d` marigold (`#1b1004`, 12%) | the one filled action, selection |
| `--kf-ok` / `--kf-danger` | `#3ddc84` / `#ff6b5b` | status |

`hud.css` also defines `--kf-shadow` and `--kf-blur` and applies the blur to HUD buttons, although its own skill says "no glass blur". Register A forbids both; don't copy them.
