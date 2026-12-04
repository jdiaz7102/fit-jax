// Runs after `next build` (npm "postbuild"). Static files in public/ aren't touched by
// Next's basePath, so rewrite the manifest for the configured base path, and add
// .nojekyll so GitHub Pages serves the _next/ folder.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
if (!existsSync("out")) throw new Error("out/ not found — run next build first");

const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
const pre = (p) => (p.startsWith("/") ? base + p : p);
manifest.id = pre(manifest.id ?? "/");
manifest.start_url = pre(manifest.start_url ?? "/");
manifest.scope = pre(manifest.scope ?? "/");
manifest.icons = manifest.icons.map((i) => ({ ...i, src: pre(i.src) }));
writeFileSync("out/manifest.webmanifest", JSON.stringify(manifest, null, 2) + "\n");
writeFileSync("out/.nojekyll", "");
console.log(`postbuild: manifest start_url=${manifest.start_url} scope=${manifest.scope}; wrote out/.nojekyll`);
