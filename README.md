# Advanced Homoeo Clinic — website

Production build of the "Thread" concept (`../immersive/02-thread.html`): the first consultation told as a
scroll-driven WhatsApp chat, with a photoreal 3D stethoscope, capsule and globules (three.js), and live Google reviews.

```
npm install
npm run dev       # local dev server
npm run build     # static site in dist/
npm run images    # regenerate AVIF/WebP sets (up to 4K) from ../assets/img/*-4k.jpg
npm run reviews   # refresh public/reviews.json (needs GOOGLE_PLACES_API_KEY)
```

## Performance

- Critical path: ~7.5 KB JS + ~8 KB CSS (gzip), self-hosted fonts, no third-party CDNs.
- three.js (~136 KB gzip) is code-split and loaded only after `load` + idle; WebGL failure falls back to an illustration.
- Every photo is a `<picture>` with AVIF + WebP from 480 px to 4K, intrinsic size and a blurred placeholder. The lightbox
  reuses the same sources at `100vw`, so retina and 4K screens get the 3840 px file.
- The 3D renderer adapts: it drops pixel ratio and then shadows if frames average over 21 ms, and pauses when the tab is hidden.

## Google reviews

`scripts/fetch-reviews.mjs` calls the Places API (New) for place `ChIJ9dTcPC4-rjsRZNGsSD7QMPI`, keeps reviews rated
3 stars or more and writes `public/reviews.json`. The GitHub Action runs it on every push and every 6 hours, so the API key
stays in GitHub Secrets and never reaches the browser. Without a key the section shows the rating summary and links to Google.

Setup (once):
1. In Google Cloud, enable **Places API (New)** and create an API key restricted to that API.
2. In this repo: Settings → Secrets and variables → Actions → New secret `GOOGLE_PLACES_API_KEY`.
3. Actions → "Build and deploy to GitHub Pages" → Run workflow.

Google returns at most 5 reviews per request; the script asks for "most relevant" and "newest" and merges them.
