// Turns the clinic's phone photos into graded 4K masters (the "-4k.jpg" files that `npm run images` reads).
// Per photo: crop, partial white balance (keeps some warmth), levels, contrast, saturation, then a high-quality
// Lanczos resize to 4K and output sharpening matched to how much the photo was enlarged.
// Usage: node scripts/enhance.mjs [name ...]   (no names = all)
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url)) + "/..";
const IN = path.resolve(root, "../Final design/Pictures");
const OUT = path.resolve(root, "../Final design/assets/img");

const PHOTOS = {
  // 4032×3024 original: straighten the frame slightly to the examination couch, 4:3 master
  "exam-room": { src: "examination room.jpeg", size: [3840, 2880], wb: .6, levels: [1, 99.3], contrast: 1.07, sat: 1.1, bright: 1.03 },
  // 1600×900 originals: enlarged 2.4×, so a gentle clean-up first and stronger output sharpening
  "lobby-seats": { src: "lobby.jpeg", size: [3840, 2160], wb: .55, levels: [.8, 99.4], contrast: 1.06, sat: 1.08, bright: 1.03, clean: true },
  "lobby-curtains": { src: "lobby 2.jpeg", size: [3840, 2160], wb: .5, levels: [.8, 99.4], contrast: 1.05, sat: 1.04, bright: 1.03, clean: true }
};

async function enhance(name, o) {
  const base = sharp(path.join(IN, o.src), { failOn: "none" }).rotate();
  const meta = await sharp(await base.clone().toBuffer()).metadata();
  const scale = o.size[0] / meta.width;
  // partial white balance from the near-neutral bright pixels (walls, floor, ceiling), so strongly coloured
  // objects such as red curtains don't skew it; pulls each channel part of the way to neutral
  const { data } = await base.clone().resize(480).raw().toBuffer({ resolveWithObject: true });
  const sum = [0, 0, 0]; let n = 0;
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i], g = data[i + 1], b = data[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx > 150 && mx < 250 && (mx - mn) / mx < .22) { sum[0] += r; sum[1] += g; sum[2] += b; n++; }
  }
  const means = sum.map(v => v / Math.max(n, 1)), m = (means[0] + means[1] + means[2]) / 3;
  const wb = means.map(c => (m / c) ** o.wb);
  let img = base.clone();
  if (o.clean) img = img.median(3);   // softens JPEG blocking before enlarging
  img = img
    .recomb([[wb[0], 0, 0], [0, wb[1], 0], [0, 0, wb[2]]])
    .normalise({ lower: o.levels[0], upper: o.levels[1] })
    .linear(o.contrast, -(128 * (o.contrast - 1)))
    .modulate({ saturation: o.sat, brightness: o.bright })
    .resize(o.size[0], o.size[1], { fit: "cover", position: "centre", kernel: "lanczos3" })
    .sharpen(scale > 1.5 ? { sigma: 1.6, m1: .6, m2: 2.2, x1: 2 } : { sigma: .9, m1: .4, m2: 1.6 });
  const file = path.join(OUT, `${name}-4k.jpg`);
  await img.jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(file);
  console.log(`${name}: ${meta.width}×${meta.height} → ${o.size.join("×")} (×${scale.toFixed(2)})  wb ${wb.map(v => v.toFixed(3)).join("/")}`);
}

const names = process.argv.slice(2);
for (const [name, o] of Object.entries(PHOTOS)) if (!names.length || names.includes(name)) await enhance(name, o);
