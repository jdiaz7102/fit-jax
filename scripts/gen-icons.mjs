// Generates PWA / iOS icons from the FIT JAX concept-3 mark (run: npm run icons)
//   brand/fitjax-icon.svg          square black tile, mark ~70% wide  → any-purpose icons, apple-touch, favicon
//   brand/fitjax-icon-maskable.svg square black tile, mark ~56% wide  → maskable (inside the 80% safe zone)
//   brand/fitjax-mark-tile.svg     rounded black tile                 → in-app header logo (public/icons/logo.svg)
import sharp from "sharp";
import { readFileSync, mkdirSync, copyFileSync } from "node:fs";

const any = readFileSync("brand/fitjax-icon.svg");
const maskable = readFileSync("brand/fitjax-icon-maskable.svg");
const fav = readFileSync("brand/fitjax-favicon.svg"); // tighter crop + heavier strokes for 32px
mkdirSync("public/icons", { recursive: true });
const out = [
  ["public/icons/icon-192.png", 192, any],
  ["public/icons/icon-512.png", 512, any],
  ["public/icons/apple-touch-icon.png", 180, any],
  ["public/apple-touch-icon.png", 180, any],
  ["public/icons/maskable-192.png", 192, maskable],
  ["public/icons/maskable-512.png", 512, maskable],
  ["public/favicon-32.png", 32, fav],
];
for (const [file, size, svg] of out) {
  await sharp(svg, { density: 300 }).resize(size, size).flatten({ background: "#0A0B0C" }).png().toFile(file);
  console.log("wrote", file);
}
copyFileSync("brand/fitjax-mark-tile.svg", "public/icons/logo.svg");
console.log("wrote public/icons/logo.svg");
