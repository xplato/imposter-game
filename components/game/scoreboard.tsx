"use client";

import { motion } from "motion/react";
import { useGame } from "./game-context";
import { PlayerToken } from "./player-token";

export function Scoreboard({ gained = {} }: { gained?: Record<string, number> }) {
  const { players } = useGame();
  const ranked = [...players].sort((a, b) => b.score - a.score);
  return (
    <ol className="flex flex-col">
      {ranked.map((each) => (
        <li key={each.id} className="flex h-12 items-center gap-3 border-b last:border-b-0">
          <PlayerToken player={each} away={!each.connected} className="size-8" />
          <span className="truncate font-medium">{each.name}</span>
          {gained[each.id] ? (
            <motion.span
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5, type: "spring", stiffness: 300, damping: 16 }}
              className="ml-auto font-semibold text-primary"
            >
              +{gained[each.id]}
            </motion.span>
          ) : (
            <span className="ml-auto" />
          )}
          <span className="font-display w-8 text-right text-2xl tabular-nums">{each.score}</span>
        </li>
      ))}
    </ol>
  );
}
