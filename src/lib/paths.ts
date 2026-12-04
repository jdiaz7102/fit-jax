/**
 * Base path for hosting under a sub-path (e.g. GitHub Pages at /fit-jax).
 * Set NEXT_PUBLIC_BASE_PATH at build time; empty = served from the domain root.
 * Next.js <Link> and router calls add the base path automatically; use `asset()`
 * only for raw URLs (img src, <a href>, metadata, service worker, notifications).
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

export function asset(path: string): string {
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}
