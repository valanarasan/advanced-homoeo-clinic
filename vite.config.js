import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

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

/* Build-only: inline the (small) stylesheet so nothing blocks the first paint, preload the two above-the-fold
   fonts, and add a Content-Security-Policy whose script hashes match the inline scripts exactly. */
function critical() {
  return {
    name: "critical",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const htmlAsset = Object.values(bundle).find(a => a.fileName === "index.html");
      let html = String(htmlAsset.source);
      for (const [name, a] of Object.entries(bundle)) {
        if (!name.endsWith(".css")) continue;
        const css = String(a.source).replace(/url\(\.\//g, "url(./assets/");
        const tag = new RegExp(`<link rel="stylesheet"[^>]*href="\\./${name.replace(/[.]/g, "\\.")}"[^>]*>`);
        if (!tag.test(html)) continue;
        html = html.replace(tag, () => `<style>${css}</style>`);
        delete bundle[name];
      }
      const fonts = Object.keys(bundle).filter(n => /(dm-sans-latin-opsz-normal|gloock-latin-400-normal).*\.woff2$/.test(n)).sort();
      const preloads = fonts.map(f => `<link rel="preload" as="font" type="font/woff2" href="./${f}" crossorigin>`).join("");
      const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
      const csp = ["default-src 'self'", `script-src 'self' ${hashes.join(" ")}`, "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: https://*.googleusercontent.com https://*.ggpht.com", "font-src 'self'", "connect-src 'self'",
        "object-src 'none'", "base-uri 'self'", "form-action 'none'", "upgrade-insecure-requests"].join("; ");
      html = html.replace('<meta name="color-scheme" content="light">', m => `${m}\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n${preloads}`);
      htmlAsset.source = html;
    }
  };
}

export default defineConfig({
  base: "./",
  plugins: [pictures(), critical()],
  build: {
    target: "es2022",
    sourcemap: true,
    cssCodeSplit: true,
    chunkSizeWarningLimit: 600,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: { output: { manualChunks: id => (id.includes("node_modules/three") ? "three" : undefined) } }
  }
});
