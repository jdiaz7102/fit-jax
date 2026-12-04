// Generates PWA / iOS icons from brand/fitjax-logo.svg (run: npm run icons)
import sharp from "sharp";
import { readFileSync, mkdirSync, copyFileSync } from "node:fs";

const svg = readFileSync("brand/fitjax-logo.svg");
mkdirSync("public/icons", { recursive: true });
const out = [
  ["public/icons/icon-192.png", 192, 0],
  ["public/icons/icon-512.png", 512, 0],
  ["public/icons/apple-touch-icon.png", 180, 0],
  ["public/icons/maskable-192.png", 192, 0.12],
  ["public/icons/maskable-512.png", 512, 0.12],
  ["public/favicon-32.png", 32, 0],
];
for (const [file, size, padFrac] of out) {
  const inner = Math.round(size * (1 - padFrac * 2));
  const img = await sharp(svg, { density: 384 }).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: "#050606" } })
    .composite([{ input: img, gravity: "center" }])
    .flatten({ background: "#050606" })
    .png()
    .toFile(file);
  console.log("wrote", file);
}
copyFileSync("brand/fitjax-logo.svg", "public/icons/logo.svg");
