import type { Profile } from "@/game/protocol";
import { COLORS } from "@/game/appearance";
import { cn } from "@/lib/utils";

export function PlayerToken({
  player,
  away = false,
  className,
}: {
  player: Pick<Profile, "color" | "emoji">;
  away?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "@container inline-grid size-10 shrink-0 place-items-center rounded-full transition-[filter,opacity] duration-300 select-none",
        away && "opacity-45 grayscale",
        className,
      )}
      style={{
        backgroundColor: COLORS[player.color].fill,
        // A pressed edge, like a painted wooden counter.
        boxShadow:
          "inset 0 -0.14em 0 rgb(0 0 0 / 0.16), inset 0 0.1em 0 rgb(255 255 255 / 0.28)",
      }}
    >
      <span className="text-[56cqw] leading-none">{player.emoji}</span>
    </span>
  );
}
