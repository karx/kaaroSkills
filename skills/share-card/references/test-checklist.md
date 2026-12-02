# share-card test checklist

Two layers, as in kaaroTaken: pure unit tests with `node --test` (`tests/card.test.mjs`) and a headless-Chrome smoke (`tests/smoke.mjs`, Playwright with `/usr/bin/google-chrome`).

## Unit (pure, no browser)

- [ ] Every field has a unique `id`, a `label` and a `hint`
- [ ] Assembler turns raw readings into plain lines; a missing reading yields `''` and the field is **not offered**
- [ ] Coarsening: browser line has no `Mozilla/…` string; time zone shows only an offset; fonts is a count; hash shows only the first 16 characters and only when enabled
- [ ] `selectFields`: only enabled ids are drawn; `withheld` is a number, never names or values
- [ ] The SVG omits a hidden field entirely (label **and** value)
- [ ] Headline numbers (`one in N`, bits) are identical whatever is hidden, and whatever the signature is
- [ ] Hostile strings (`<script>`, `"`, `'`, `&`, `</text>`) in any browser-provided field are escaped
- [ ] SVG is well-formed at the declared size, has no `style=""`, and no external reference (`href=`, `src=`, `url(http`, `@import`)
- [ ] Every value fits its column at the monospace width (font-size × 0.6 per char) at the max cap
- [ ] Verdict wording at each threshold
- [ ] Colours in the renderer equal the stylesheet's tokens (token-drift test)
- [ ] `cleanSignature`: strips control, zero-width, bidi, isolate characters; drops `< > " \``; collapses spaces; caps length; NFC; empty stays empty
- [ ] Signature is printed, escaped, absent when empty, fits left of the divider, and doesn't move numbers or filtering
- [ ] **Safe defaults**: with defaults only the headline and the one default-on line are present; a regex over the SVG for every opt-in value (city, GPU, hash prefix …) finds nothing

## Smoke (headless Chrome)

- [ ] Console clean; no page errors
- [ ] **Requests**: every request is same-origin (record `page.on('request')`); none to analytics, CDNs or fonts hosts
- [ ] **No leaks of the signature**: type a distinctive name ("ZedQuux"); then `decodeURIComponent` every request URL and assert no match
- [ ] **Link is bare**: the shown/copied URL has no `?` and no name; loading with `?from=Name&…` shows nothing from it
- [ ] **No storage**: `localStorage.length + sessionStorage.length === 0`, `document.cookie === ''`, no IndexedDB databases, no service worker registration, after generating, signing and toggling
- [ ] The preview `<img>` is a `blob:` URL and becomes ready (`data-ready=1`); `data-rows` follows the switches; `data-signed` follows the name
- [ ] Switch a line on/off: preview rebuilds; switching all off still yields a valid image with the withheld bar
- [ ] The exported file: `fetch(blobUrl)` (or the download event) is `image/png`, width = `1200 × scale`, height = `630 × scale`
- [ ] Share button hidden when `navigator.share` is missing; Save PNG and Copy link still work; Share with Attach off sends the link only (stub `navigator.share`, inspect args)
- [ ] One heading and one primary (orange) action in the section; one action row; targets ≥ 44px; focus ring visible
- [ ] With reduced motion, nothing animates in the section
- [ ] CSP unchanged (`img-src 'self' data: blob:`, no `connect-src` additions)

## Visual

- [ ] Look at the PNG itself at 100% (not only the preview): text not clipped at the maximum field length and the maximum signature; redaction bar present when anything is withheld
- [ ] Open the static link preview image directly; check size (1200×630) and weight; validate unfurl once on a real chat app (an external validator is a manual step the owner runs, not shipped in the page)
