import { cn } from "@/lib/utils";

export function Eye({ look = -1, className }: { look?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("inline-block overflow-visible", className)}>
      <circle cx="12" cy="12" r="11" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
      <circle cx={12 + look * 4.6} cy="12" r="4.6" fill="var(--ink)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display inline-flex items-baseline text-2xl", className)}>
      <span className="sr-only">Imposter</span>
      <span aria-hidden>Imp</span>
      <Eye
        look={0.9}
        className="mx-[0.035em] size-[0.54em] translate-y-[0.02em] animate-blink [transform-box:fill-box] [transform-origin:center]"
      />
      <span aria-hidden>ster</span>
    </span>
  );
}
