/* Builds the design-review pages (review/ -> dist/review/) for GitHub Pages only.
   The Plesk deploy never runs this, so the designs stay off the live site.
   - <pic name sizes alt [loading] [class]> becomes an AVIF/WebP <picture> that reuses dist/img
   - {{emblem}} becomes the clinic logo as vector shapes, so it can be animated */
import { readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, rmSync } from "node:fs";
const root = new URL("../", import.meta.url), src = new URL("review/", root), out = new URL("dist/review/", root);
const manifest = JSON.parse(readFileSync(new URL("img-manifest.json", root), "utf8"));

// the twin snakes: one centre line through these points, mirrored for the other side
const pts = [[572, 356], [600, 326], [645, 316], [680, 334], [690, 372], [672, 425], [625, 468], [572, 494], [500, 520], [430, 553], [407, 602], [427, 652], [500, 687], [560, 717], [573, 752], [550, 797], [497, 826], [452, 852], [439, 886], [455, 918], [490, 937]];
const curve = p => p.slice(0, -1).reduce((d, a, i) => {
  const z = p[i - 1] || a, b = p[i + 1], c = p[i + 2] || b, r = n => Math.round(n * 10) / 10;
  return d + `C${r(a[0] + (b[0] - z[0]) / 6)} ${r(a[1] + (b[1] - z[1]) / 6)} ${r(b[0] - (c[0] - a[0]) / 6)} ${r(b[1] - (c[1] - a[1]) / 6)} ${b[0]} ${b[1]}`;
}, `M${p[0]}`);
const feathers = ["759 90 833 106 899 116 996 118 971 163 852 125", "681 60 783 120 850 153 912 173 950 178 978 177 900 240 888 243 846 215 772 156 726 112", "634 42 692 107 749 163 810 214 855 245 786 274 772 266 691 163 632 77", "624 89 705 212 781 303 714 327 653 210 612 115", "600 128 630 211 663 276 605 278 583 146", "566 157 578 235 591 295 555 299 547 217 547 167"];
const wing = feathers.map((f, i) => `<path class="f f${i + 1}" pathLength="1" d="M${f}Z"/>`).join("");
const snake = `<path class="sn" pathLength="1" d="${curve(pts)}"/><ellipse class="hd" cx="565" cy="381" rx="27" ry="35" transform="rotate(22 565 381)"/><ellipse class="ey" cx="559" cy="388" rx="8" ry="12" transform="rotate(10 559 388)"/>`;
const mirror = s => `<g transform="matrix(-1 0 0 1 1000 0)">${s}</g>`;
const emblem = `<circle class="disc" cx="500" cy="477" r="411"/><g class="wing">${wing}</g>${mirror(`<g class="wing">${wing}</g>`)}<path class="staff" pathLength="1" d="M475 135H525V172H531V315H522L512 999H487L478 315H470V172H475Z"/>${snake}${mirror(snake)}<circle class="ball" cx="500" cy="60" r="53"/>`;

const up = d => "../".repeat(d);
function page(html, depth) {
  return html.replaceAll("{{emblem}}", emblem).replace(/<pic\s([^>]*?)\/?>/g, (_, a) => {
    const o = Object.fromEntries([...a.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]])), m = manifest[o.name];
    if (!m) throw new Error("Unknown picture " + o.name);
    const base = up(depth) + "img/" + o.name, set = e => m.widths.map(w => `${base}-${w}.${e} ${w}w`).join(", ");
    return `<picture><source type="image/avif" srcset="${set("avif")}" sizes="${o.sizes}"><img src="${base}-${m.widths.find(w => w >= 1200)}.webp" srcset="${set("webp")}" sizes="${o.sizes}" width="${m.width}" height="${m.height}" alt="${o.alt || ""}"${o.class ? ` class="${o.class}"` : ""}${o.loading === "eager" ? "" : ' loading="lazy"'} decoding="async" style="background-color:${m.color}"></picture>`;
  });
}
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true });
for (const f of readdirSync(src, { recursive: true })) if (f.endsWith(".html")) writeFileSync(new URL(f, out), page(readFileSync(new URL(f, src), "utf8"), f.split("/").length));
console.log("review pages -> dist/review");
