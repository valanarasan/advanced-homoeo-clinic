// Builds responsive AVIF + WebP sets (up to 4K) from the clinic's photos and writes img-manifest.json.
// Run once after changing a source photo: npm run images
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url)) + "/..";
const SRC = path.resolve(root, "../Final design/assets/img");
const OUT = path.resolve(root, "public/img");
const WIDTHS = [480, 800, 1200, 1600, 2400, 3840];

const ALL = ["signboard", "clinic-front", "doctor-face", "doctor-portrait", "doctor-wide", "entrance", "lobby", "lobby-wide", "lobby-seats", "exam-room", "cert-registration", "cert-nutrition", "cert-bach"];
// ONLY=doctor-face npm run images  regenerates one photo and keeps the rest of the manifest
const photos = process.env.ONLY ? ALL.filter(n => process.env.ONLY.split(",").includes(n)) : ALL;

await mkdir(OUT, { recursive: true });
let manifest = {};
if (process.env.ONLY) { try { manifest = JSON.parse(await (await import("node:fs/promises")).readFile(path.resolve(root, "img-manifest.json"), "utf8")); } catch {} }

for (const name of photos) {
  const src = `${SRC}/${name}-4k.jpg`;
  const img = sharp(src, { failOn: "none" });
  const { width, height } = await img.metadata();
  const { dominant } = await img.stats();
  const extra = name === "doctor-face" ? [160, 320] : [];   // the round avatars are only 46-52 px wide
  const widths = [...new Set([...extra, ...WIDTHS.filter(w => w < width), width])];
  for (const w of widths) {
    const r = sharp(src).resize({ width: w, withoutEnlargement: true }).withMetadata({ orientation: undefined });
    await r.clone().avif({ quality: w > 2000 ? 58 : 52, effort: 6 }).toFile(`${OUT}/${name}-${w}.avif`);
    await r.clone().webp({ quality: w > 2000 ? 82 : 78, effort: 6 }).toFile(`${OUT}/${name}-${w}.webp`);
  }
  // tiny blurred placeholder shown while the real image decodes
  const lqip = await sharp(src).resize(24).blur(1.2).webp({ quality: 40 }).toBuffer();
  manifest[name] = { width, height, widths, color: `rgb(${dominant.r},${dominant.g},${dominant.b})`, lqip: `data:image/webp;base64,${lqip.toString("base64")}` };
  console.log(name, width + "x" + height, widths.join(","));
}

if (!process.env.ONLY) {
// logo: square app icons + header sizes
const logo = `${SRC}/logo-4k.png`;
for (const w of [96, 192, 384, 512]) {
  const r = sharp(logo).resize(w, w, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } });
  await r.clone().webp({ quality: 90 }).toFile(`${OUT}/logo-${w}.webp`);
  await r.clone().avif({ quality: 70 }).toFile(`${OUT}/logo-${w}.avif`);
  await r.clone().png({ compressionLevel: 9, palette: true }).toFile(`${OUT}/logo-${w}.png`);
}
await sharp(logo).resize(180, 180, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }).png().toFile(`${OUT}/apple-touch-icon.png`);
// social card
await sharp(`${SRC}/clinic-front-4k.jpg`).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 80, mozjpeg: true }).toFile(`${OUT}/og.jpg`);

}
await writeFile(path.resolve(root, "img-manifest.json"), JSON.stringify(manifest, null, 2));
console.log("done");
