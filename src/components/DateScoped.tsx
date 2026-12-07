"use client";
import { Suspense, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { isDateKey, todayKey } from "@/lib/dates";
import { useAppData } from "@/lib/store";

function Inner({ children }: { children: (date: string) => ReactNode }) {
  const d = useSearchParams().get("d");
  const data = useAppData();
  if (!data) return null;
  return <>{children(d && isDateKey(d) ? d : todayKey())}</>;
}

/** Page body that reads an optional ?d=YYYY-MM-DD (default today). */
export default function DateScoped({ children }: { children: (date: string) => ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Inner>{children}</Inner>
    </Suspense>
  );
}
