import type { NextConfig } from "next";

// FIT JAX is a pure static PWA: `next build` writes a static site to ./out
// (no server, no API routes, no middleware). Headers live in vercel.json.
const nextConfig: NextConfig = {
  output: "export",
  reactStrictMode: true,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
