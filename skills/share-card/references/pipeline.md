# share-card pipeline notes

Source of truth: `karx/kaaroTaken` `src/share/*`, `src/ui/share-card.js`. This is the shape, so you can port it without re-deriving it.

## Rasterise

```js
export const exportScale = (dpr = devicePixelRatio || 1) => Math.min(3, Math.max(2, Math.ceil(dpr)));

export async function svgToPNG(svg, { width, height, scale = exportScale() }) {
  const img = new Image();
  img.decoding = 'sync';
  const loaded = new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('SVG could not be rendered')); });
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await loaded;
  try { await img.decode(); } catch {}                       // hint only
  const c = document.createElement('canvas');
  c.width = Math.round(width * scale); c.height = Math.round(height * scale);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);               // warm-up: data-URL fonts on first draw
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/png'));
}
```

## Deliver

```js
export async function shareBlob(blob, { title, text, url, filename }) {
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ title, text, ...(url ? { url } : {}), files: [file] }); return 'shared'; }
    catch (e) { if (e?.name === 'AbortError') return 'cancelled'; throw e; }
  }
  return downloadBlob(blob, filename);                       // <a download> + URL.revokeObjectURL after 1s
}
```

## Inline the font

Fetch each woff2 from your own origin, convert to base64 in 32 KB chunks (`String.fromCharCode(...bytes.subarray(i, i+0x8000))`), emit `@font-face{font-family:'X';font-weight:400;src:url(data:font/woff2;base64,…) format('woff2')}` into the SVG `<style>`. Catch failure and return `''` so the SVG falls back to the system font. Cache the promise.

## SVG rules

- `xmlns`, `width`, `height`, `viewBox` all present; `role="img"` and an `aria-label` that contains only generic text and the headline.
- `<text>` with `white-space:pre` and the font stack; no `style=""` attributes; no external `href`/`src`/`url(http…)`/`@import` (a test greps for them).
- No HTML entities beyond the five XML ones; use Unicode directly (`—`, `’`, `·`, `×`).
- Colours as solid hex (no `rgba()` fills; use `opacity`).
- One `esc()` function applied inside the text helper, so a forgotten call can't happen at a call site.

## Composer state

- `enabled()` = Set of checked switch ids; `render()` reads it, the signature input and nothing else.
- Debounce input (90 ms); a monotonically increasing run id drops stale results; revoke the previous object URL.
- Set `data-ready`, `data-rows`, `data-signed` on the preview for tests; keep `alt` generic plus counts ("3 details shown, 8 withheld, signed").
- Disable Save/Share until the first Blob exists.

## kaaroTaken field set (example, 12 lines)

city (from the time-zone name), time zone (UTC offset only), language, graphics card, fonts (count), screen, viewport, hardware, browser and OS (`defaultOn`), connection, battery, fingerprint (first 16 of 64 hex). Cap each value at 40 characters.
