// Fetches the clinic's Google reviews with the Places API (New) and writes public/reviews.json.
// Keeps only reviews rated 3 stars or more. Runs in CI on a schedule, so the API key never reaches the browser.
//   GOOGLE_PLACES_API_KEY=... npm run reviews
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const PLACE_ID = process.env.GOOGLE_PLACE_ID || "ChIJ9dTcPC4-rjsRZNGsSD7QMPI";
const KEY = process.env.GOOGLE_PLACES_API_KEY;
const MIN_RATING = 3;
const out = fileURLToPath(new URL("../public/reviews.json", import.meta.url));

if (!KEY) { console.log("GOOGLE_PLACES_API_KEY not set: keeping the existing reviews.json"); process.exit(0); }

async function details(sort) {
  const url = `https://places.googleapis.com/v1/places/${PLACE_ID}?languageCode=en${sort ? "&reviewSort=" + sort : ""}`;
  const res = await fetch(url, { headers: { "X-Goog-Api-Key": KEY, "X-Goog-FieldMask": "rating,userRatingCount,reviews,googleMapsUri" } });
  if (!res.ok) throw new Error(`Places API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

try {
  // The API returns up to 5 reviews per request; ask for "most relevant" and "newest" and merge them.
  const a = await details();
  const b = await details("NEWEST").catch(() => ({ reviews: [] }));
  const seen = new Set();
  const reviews = [...(a.reviews || []), ...(b.reviews || [])]
    .filter(r => (r.rating || 0) >= MIN_RATING)
    .map(r => ({
      author: r.authorAttribution?.displayName || "Google user",
      profile: r.authorAttribution?.uri || null,
      photo: r.authorAttribution?.photoUri || null,
      rating: r.rating,
      text: (r.originalText?.text || r.text?.text || "").trim(),
      relative: r.relativePublishTimeDescription || "",
      time: r.publishTime || null,
      link: r.googleMapsUri || null
    }))
    .filter(r => { const k = r.author + "|" + r.time; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((x, y) => (y.text ? 1 : 0) - (x.text ? 1 : 0) || (y.time || "").localeCompare(x.time || ""));
  const data = { source: "google", updated: new Date().toISOString(), rating: a.rating ?? null, count: a.userRatingCount ?? null, mapsUrl: a.googleMapsUri || null, reviews };
  await writeFile(out, JSON.stringify(data, null, 2) + "\n");
  console.log(`reviews.json: ${reviews.length} reviews (rating ${data.rating}, ${data.count} total)`);
} catch (e) {
  // Never fail the deploy over reviews: the site keeps the last good file.
  console.warn("Could not refresh reviews, keeping the existing file:", e.message);
  JSON.parse(await readFile(out, "utf8"));
}
