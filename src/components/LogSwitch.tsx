"use client";
import Link from "next/link";

/** Quick switch between the Peptide Log and Supplements tabs (they sit next to each other). */
export default function LogSwitch({ date, current }: { date: string; current: "peptides" | "supplements" }) {
  const item = (id: "peptides" | "supplements", label: string) => {
    const on = current === id;
    return (
      <Link
        href={`/day/?d=${date}&tab=${id}`}
        data-testid={`log-switch-${id}`}
        aria-current={on ? "page" : undefined}
        className={`flex min-h-12 flex-1 items-center justify-center rounded-full text-sm font-semibold ${on ? "bg-accent text-on-accent" : "text-muted"}`}
      >
        {label}
      </Link>
    );
  };
  return (
    <div className="flex gap-1 rounded-full bg-card-2 p-1" role="tablist" aria-label="Peptide log or supplements">
      {item("peptides", "Peptide log")}
      {item("supplements", "Supplements")}
    </div>
  );
}
