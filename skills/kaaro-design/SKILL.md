---
name: kaaro-design
description: "Apply the kaaro design language (Register A, colour is grammar): tokens, sharp corners, 4px rhythm, one orange action, 44px targets, 2px focus. Use before changing, reviewing or polishing any UI."
version: 1.0.0
allowed-tools: Read, Write, Edit, Glob, Bash
argument-hint: "[page, component or PR to design or review]"
scope: global
platforms:
  - claude-code
  - grok
---

# kaaro-design

The look and the rules behind it for every kaaro page: a dark, sharp, monospaced "financial terminal" register in which **colour is grammar** — each hue has one meaning everywhere, and is never decoration. Use it to build a surface, to review one, or to polish one before a PR.

Token values, roles and measured contrast are in [`references/tokens.md`](references/tokens.md). Patterns (proportional strip, one-action rule, eyebrows, focus, motion) are in [`references/patterns.md`](references/patterns.md). The code wins over these docs when they disagree; the sources are at the bottom.

## 1. The rules

1. **Colour is grammar.** One meaning per hue, in every page of a project:
   - orange `--k-accent` = the primary action or interactive thing, nothing else;
   - amber `--k-label` = labels, identifiers, field names;
   - yellow `--k-data` = the key data value;
   - cyan `--k-select` = focused, selected, expanded;
   - green `--k-geo` = live, positive, spatial;
   - red `--k-err` = error, failure, high exposure;
   - grey-green `--k-dim` = inactive chrome (non-text only), `--k-dim-text` = secondary text, `--k-body` = reading text.
   A new meaning gets a new token, added in one place, not a new hex in a component. Never blue chrome, shadows, gradients or large radii (the kaaroSessions design-lint test enforces this).
2. **Tokens only.** No hard-coded colour, size or space where a token exists. Data palettes (project colours, chart hues) belong to their owner and are not chrome.
3. **Sharp.** `border-radius: 0` everywhere (set it globally; include range-slider pseudo-elements, which need their own rules). Separation is a **1px line** (`--k-border`, `--k-border-strong`), never a shadow, blur or glass. No hover lift or transform.
4. **4px rhythm.** Space comes from `--k-s1…` (4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96, 128). No 5px, 7px, 10px or 15px paddings.
5. **Mono eyebrows.** Section eyebrows and panel titles are 11px, uppercase, `letter-spacing: 0.12em` (`--k-track-caps`), mono, amber. Body copy is 14–16px.
6. **One orange action per section.** Exactly one filled `--k-accent` button per surface or section (text on it is `--k-accent-ink`). Everything else is a dark surface with a 1px line. Selected or active = cyan border or an accent bar, not a second filled button.
7. **Targets and focus.** Every control is ≥ 44px (`--k-tap`); HUD or top-level controls 48px (`--k-hud`). `:focus-visible` is a 2px solid outline with 2px offset on every interactive element, never removed.
8. **Contrast.** Text ≥ 4.5:1 on its actual background (panel/card, not just black). `--k-dim` fails as text (2.4–2.6:1): use `--k-dim-text` (≥ 5.2:1). Icon-only buttons need an `aria-label` that starts with their visible text, if any.
9. **Motion.** Colour transitions only, 150ms (`--k-fast`). `prefers-reduced-motion: reduce` (and any in-app toggle) turns off trails, shimmer, count-ups, parallax and auto-advancing reveals; the final state must be the same content, shown still. No full-screen flashes.
10. **Nothing third-party.** No external fonts, CDNs, analytics, embeds or tracking pixels. Self-host the font (IBM Plex Mono 400/600/700 woff2 in `assets/fonts/`, `font-display: swap`), vendor any library, and make the CSP prove it: `default-src 'none'`, `connect-src 'self'`, `font-src 'self'`, `img-src 'self' data: blob:`. Icons are inline stroke SVG (square caps, miter joins), no icon fonts and no emoji as buttons.
11. **Copy.** Text nodes only for anything user- or browser-supplied (no `innerHTML`). Say what happened, with the real value; no filler, no hype.

## 2. Build a surface

1. Read the project's `styles/tokens.css` (or `design-tokens.mjs`) and the page you touch first.
2. Pick the section's single primary action; everything else is secondary (line, no fill).
3. Map every colour you use to a grammar role from rule 1. If you can't name the role, remove the colour.
4. Check at 1280×800 and 390×844: no horizontal scroll, nothing overlapping, targets ≥ 44px.
5. Reduced motion and keyboard pass (Tab through, see the 2px ring, nothing trapped).

## 3. Polish and review routine (the kaaroTaken routine)

Used for design-polish PRs. In order:

1. **Branch, PR, never merge.** Work on a topic branch; open a PR into the project's integration branch; the owner merges. Never push to the integration branch (`feat/v1` for kaaroTaken, `master`/`main` elsewhere), never force-push others' branches, never enable auto-merge.
2. **Before/after shots.** Capture the same views before and after, desktop (1280 wide) and mobile (390 wide). **Wait until reveals settle**: staged intros, count-ups, typewriter text and lazy sections must be at rest, or the shot is of a half-state. For long pages, scroll to each section and wait. Run once more with reduced motion on.
3. **Composites.** Put before and after side by side in one image per view (labelled "before" / "after"), so the diff reads at a glance in the PR. Commit them under the project's docs folder only if the project does that (kaaroTaken: `docs/<topic>/`).
4. **Smoke, Lighthouse, axe.** Run the project's smoke test (headless Chrome: console clean, same-origin requests only, no cookies or storage, flows work). Lighthouse accessibility and best practices stay **100**; SEO is low by design on noindex pages. axe reports **0** violations, on desktop and mobile, with the revealed state open, not just the first paint.
5. **Landing-page five-second test.** Show the first screen for five seconds, then ask: what is this? what does it do to me? what is the one thing to do next? If any answer needs scrolling or a second read, cut copy until it doesn't. One headline, one sentence, one orange action.
6. **Report.** PR link, what changed and why, before/after composites, the numbers from step 4, and anything left unresolved. Say plainly what you did not check.

## 4. Review checklist

- [ ] Every colour is a token with a grammar role; orange appears once per section
- [ ] `border-radius: 0`, 1px lines, no shadows/gradients/blur
- [ ] Spacing on the 4px scale; eyebrows 11px mono uppercase tracked
- [ ] Targets ≥ 44px, `:focus-visible` 2px ring everywhere
- [ ] Text contrast ≥ 4.5:1 on its real background; `--k-dim` not used for text
- [ ] Reduced motion honoured (CSS and JS); no flashing
- [ ] No third-party request, font or script; CSP intact
- [ ] No layout shift or overflow at 390 and 1280 wide; mobile bar doesn't wrap or clip
- [ ] Before/after composites, smoke, Lighthouse 100, axe 0, five-second test done

## Sources

Not duplicated here; read them for the full text.

- Colour roles and base chrome: `karx/kaaroSessions` [`experience/design-tokens.mjs`](https://github.com/karx/kaaroSessions/blob/master/experience/design-tokens.mjs) (Register A, "colour is grammar"); contrast pass in `docs/PANEL-WCAG-CONTRAST.md`; the proportional strip in `notes/skills/proportional-strip-ui.md`.
- Shape, rhythm, focus, accent discipline: `karx/kaaroFireworks` [`css/hud.css`](https://github.com/karx/kaaroFireworks/blob/main/css/hud.css) and `.claude/skills/kaaro-design-vfx/SKILL.md` ("UI 2026"), a warmer variant of the same language (marigold accent `#ffb53d`, sans type).
- A complete small implementation: `karx/kaaroTaken` `styles/tokens.css`, `styles/dossier.css`, `AGENTS.md`.
- Provenance: this skill is **new** — a synthesis of those sources written for kaaroSkills. It is not a copy of any one file. The tokens repo is `kaaroSessions` (it was earlier called `kaaroClaudeSessions`).
