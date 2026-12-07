"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Old routes that no longer have a page: send Jax to Home. */
export default function RedirectHome({ to = "/" }: { to?: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(to);
  }, [router, to]);
  return null;
}
