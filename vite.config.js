import { defineConfig } from "vite";
import { readFileSync } from "node:fs";

/* <pic name="clinic-front" sizes="330px" alt="…" [loading] [fetchpriority] [class] [style]>
   becomes a responsive <picture> with AVIF + WebP sources up to 4K, intrinsic size and a blurred placeholder. */
function pictures() {
  const manifest = JSON.parse(readFileSync(new URL("./img-manifest.json", import.meta.url), "utf8"));
  const attrs = s => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
  return {
    name: "pictures",
    transformIndexHtml(html) {
      return html.replace(/<pic\s([^>]*?)\/?>/g, (_, a) => {
        const o = attrs(a), m = manifest[o.name];
        if (!m) throw new Error("Unknown picture " + o.name);
        const set = ext => m.widths.map(w => `img/${o.name}-${w}.${ext} ${w}w`).join(", ");
        const fallback = m.widths.find(w => w >= 1200) || m.widths.at(-1);
        const lazy = o.loading !== "eager";
        const style = `background:${m.color} url(${m.lqip}) center/cover;${o.style || ""}`;
        return `<picture><source type="image/avif" srcset="${set("avif")}" sizes="${o.sizes}"><source type="image/webp" srcset="${set("webp")}" sizes="${o.sizes}">` +
          `<img src="img/${o.name}-${fallback}.webp" width="${m.width}" height="${m.height}" alt="${o.alt || ""}"${o.class ? ` class="${o.class}"` : ""}` +
          `${lazy ? ' loading="lazy"' : ""}${o.fetchpriority ? ` fetchpriority="${o.fetchpriority}"` : ""} decoding="async" style="${style}"></picture>`;
      });
    }
  };
}

export default defineConfig({
  base: "./",
  plugins: [pictures()],
  build: {
    target: "es2022",
    cssCodeSplit: true,
    chunkSizeWarningLimit: 600,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: { output: { manualChunks: id => (id.includes("node_modules/three") ? "three" : undefined) } }
  }
});
