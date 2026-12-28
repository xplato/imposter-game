import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Screen({
  children,
  footer,
  className,
}: {
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5">
      <div className={cn("flex flex-1 flex-col gap-8 pt-4 pb-8", className)}>{children}</div>
      {footer && <ActionBar>{footer}</ActionBar>}
    </div>
  );
}

export function ActionBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 -mx-5 bg-linear-to-t from-background from-75% to-transparent px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Waiting({ children }: { children: ReactNode }) {
  return (
    <p className="grid min-h-14 place-items-center text-center text-balance text-muted-foreground">
      {children}
    </p>
  );
}
