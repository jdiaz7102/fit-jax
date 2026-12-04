import type { NextConfig } from "next";

// FIT JAX is a pure static PWA: `next build` writes a static site to ./out
// (no server, no API routes, no middleware). Headers live in vercel.json.
// NEXT_PUBLIC_BASE_PATH (e.g. "/fit-jax" for GitHub Pages) hosts it under a sub-path;
// leave it unset for root hosting (Vercel, custom domain).
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "export",
  reactStrictMode: true,
  trailingSlash: true,
  images: { unoptimized: true },
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
