import { asset } from "@/lib/paths";

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={asset("/icons/logo.svg")} width={size} height={size} alt="FIT JAX" className="rounded-[22%] shadow-lg shadow-black/40" />
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display text-2xl font-extrabold italic tracking-wide ${className}`}>
      FIT <span className="text-accent-ink">JAX</span>
    </span>
  );
}
