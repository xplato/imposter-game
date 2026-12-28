"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { useGame, useRound } from "./game-context";
import { PlayerToken } from "./player-token";

export function ClueBoard({ highlightId }: { highlightId?: string | null }) {
  const { view, player } = useGame();
  const { order, clues } = useRound();
  const { cluesPerPlayer, mode } = view.settings;

  return (
    <ul className="flex flex-col gap-1">
      {order.map((id) => {
        const speaker = player(id);
        if (!speaker) return null;
        const given = clues.filter((clue) => clue.playerId === id);
        return (
          <li
            key={id}
            className={cn(
              "flex min-h-13 items-center gap-3 rounded-2xl px-3 py-2 transition-colors",
              id === highlightId && "bg-card shadow-sm",
            )}
          >
            <PlayerToken player={speaker} away={!speaker.connected} className="size-8" />
            <span className="w-24 shrink-0 truncate font-medium">{speaker.name}</span>
            <ol className="flex flex-1 flex-wrap items-center justify-end gap-1.5">
              {Array.from({ length: cluesPerPlayer }, (_, lap) => {
                const clue = given[lap];
                if (!clue) {
                  return <li key={lap} className="mx-1 size-2.5 rounded-full bg-border" />;
                }
                if (clue.text) {
                  return (
                    <motion.li
                      key={lap}
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 460, damping: 22 }}
                      className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold wrap-anywhere"
                    >
                      {clue.text}
                    </motion.li>
                  );
                }
                return (
                  <li
                    key={lap}
                    className={cn(
                      clue.skipped
                        ? "text-sm text-muted-foreground"
                        : "mx-1 size-2.5 rounded-full bg-primary",
                    )}
                  >
                    <span className={cn(!clue.skipped && "sr-only")}>
                      {clue.skipped ? "skipped" : mode === "irl" ? "said a word" : ""}
                    </span>
                  </li>
                );
              })}
            </ol>
          </li>
        );
      })}
    </ul>
  );
}
