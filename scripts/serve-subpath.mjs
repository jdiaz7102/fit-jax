// Tiny static server that mimics GitHub Pages project hosting: out/ is served at /<base>/.
// Usage: node scripts/serve-subpath.mjs [port] [base]   (defaults: 3102 /fit-jax)
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const port = Number(process.argv[2] || 3102);
const base = (process.argv[3] || "/fit-jax").replace(/\/+$/, "");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".ico": "image/x-icon",
};
createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  let p = decodeURIComponent(url.pathname);
  if (p === base) { res.writeHead(301, { Location: base + "/" }); return res.end(); }
  if (!p.startsWith(base + "/")) { res.writeHead(404); return res.end("Not found"); }
  p = normalize(p.slice(base.length)).replace(/^(\.\.[/\\])+/, "");
  let file = join("out", p);
  try {
    let s = await stat(file);
    if (s.isDirectory()) {
      if (!url.pathname.endsWith("/")) { res.writeHead(301, { Location: url.pathname + "/" + url.search }); return res.end(); }
      file = join(file, "index.html"); s = await stat(file);
    }
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "max-age=600" });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { "Content-Type": "text/html" });
    res.end(await readFile("out/404.html").catch(() => "Not found"));
  }
}).listen(port, () => console.log(`serving out/ at http://127.0.0.1:${port}${base}/`));
