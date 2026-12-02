# kaaro design patterns

## Proportional strip

Source: `karx/kaaroSessions` `notes/skills/proportional-strip-ui.md`. A row of strips where **width = relative weight**, **colour = category** (semantic, one colour per category everywhere), and small **badges** flag exceptions. It answers "where did the effort go?" before the reader reads a number.

```js
const total = items.reduce((s, x) => s + x.weight, 0) || 1;          // || 1: no divide-by-zero on empty data
const strips = items.map((x) => ({ ...x, pct: Math.max(5, (x.weight / total) * 100) })); // 5% floor keeps tiny items visible
// render each at pct% width: ~10% tint background, full-colour 1px/2px border
```

Rules:
- Width is relative to the container, not absolute; the floor (5%) prevents vanishing strips; renormalise after flooring if exact proportion matters.
- Colour comes from one shared constant (`TOOL_COLORS` in the source); the same category is the same colour in every view.
- The "current" or live segment gets one distinct treatment (a thicker leading border, an open edge), and only one.
- Badges are text/glyphs for exceptions only; don't badge the common case.
- Compute lazily on first expand and cache; the strip must still read without colour (label each strip, or have a legend), because colour alone fails colour-blind readers.

## One orange action per section

Each section ends in at most one filled `--k-accent` control, text in `--k-accent-ink`. Secondary actions are `--k-card` with a 1px `--k-border-strong` line, text `--k-body`. Hover = accent border and text, no lift. A destructive or risky action is not a second orange button: it is a line button in `--k-err`. A section whose job is reading has no orange at all. Link hand-offs between sections ("what you can do about it" → the next section's action) are text links, not another button.

## Eyebrows, labels, values

```
SECTION NAME            ← 11px mono, uppercase, 0.12em tracking, --k-label (amber)
Headline in body text   ← --k-fs-xl+, --k-body
field name              ← --k-label
value found             ← --k-data (yellow), real value, not a paraphrase
```

Yellow marks what the page measured or the user disclosed, so it must never be used for emphasis. If a row is both a label and a value, label amber, value yellow.

## Focus and selection

`:focus-visible` → 2px solid outline, 2px offset, on **every** interactive element (`a, button, input, textarea, summary, [tabindex]`). Selected/expanded state is cyan border plus `aria-selected` / `aria-expanded`; never colour alone. Don't suppress `:focus` globally without replacing it.

## Targets

Interactive area ≥ 44px both ways (`min-height: var(--k-tap)`), even if the glyph is smaller; pad rather than shrink. Inline text links in prose are exempt only when the surrounding line height gives the target. Icon-only controls are 48px (`--k-hud`) with an `aria-label`.

## Motion and reveals

- Allowed: 150ms colour/border transitions; staged reveals that add information in order (a verdict that counts up) **if** reduced motion shows the final state immediately.
- With `prefers-reduced-motion: reduce`: no count-ups, typewriter, shimmer, parallax, auto-scroll; render the settled DOM at once. Test both modes; for screenshots wait for the settled state.
- Never flash more than 3 times a second; no full-screen luminance jumps.

## Top bar and mobile

Terminal-dense top bar (36px; 28px and an accent-coloured uppercase title in kaaroSessions). On narrow screens (≤ 340px) compact labels (swap long links for short ones) rather than letting the bar wrap or overflow; always test the state after reveals (extra content such as counts can overflow a bar that fit at first paint).

## Self-hosted font

```css
@font-face { font-family:'IBM Plex Mono'; src:url('../assets/fonts/ibm-plex-mono-latin-400-normal.woff2') format('woff2'); font-weight:400; font-style:normal; font-display:swap; }
/* repeat for 600 and 700 */
```

Ship only the latin subsets you use. `font-src 'self'` in the CSP. If a canvas or SVG-to-PNG export needs the font, inline it into the SVG as a `data:` `@font-face` (an SVG drawn through `<img>` cannot load any external file) — see the `share-card` skill.

## Icons

Inline `<svg>`, 24px viewBox, `stroke="currentColor"`, `fill="none"`, stroke-width ~1.75, `stroke-linecap="square"`, `stroke-linejoin="miter"`. Either a `<symbol>` sprite once per page (add a new icon to the sprite of every page that uses it) or a small `icon(name)` builder that creates nodes (never `innerHTML`). Decorative: `aria-hidden="true" focusable="false"`.
