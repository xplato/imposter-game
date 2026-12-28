"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatList, plural } from "@/lib/format";
import { useGame } from "./game-context";
import { CardBack } from "./playing-card";
import { PlayerToken } from "./player-token";
import { Scoreboard } from "./scoreboard";
import { Screen, Waiting } from "./screen";

export function Finished() {
  const { view, send, isHost, players, player } = useGame();
  const best = Math.max(...players.map(({ score }) => score));
  const winners = players.filter(({ score }) => score === best);
  const names =
    winners.length === 1 && winners[0].id === view.you
      ? "You win!"
      : winners.length === players.length
        ? "It’s a tie"
        : `${formatList(winners.map(({ name }) => name))} ${winners.length === 1 ? "wins" : "win"}!`;

  return (
    <>
      <FallingCards />
      <Screen
        footer={
          isHost ? (
            <Button size="xl" className="w-full" onClick={() => send({ type: "again" })}>
              Play again
            </Button>
          ) : (
            <Waiting>{player(view.hostId)?.name} can start another game.</Waiting>
          )
        }
      >
        <div className="flex flex-1 flex-col items-center justify-center gap-6 pt-8 text-center">
          <div className="flex flex-wrap justify-center -space-x-4">
            {winners.map((winner, i) => (
              <motion.div
                key={winner.id}
                initial={{ y: -260, rotate: -30 }}
                animate={{ y: 0, rotate: 0 }}
                transition={{ delay: 0.15 * i, type: "spring", stiffness: 190, damping: 12 }}
              >
                <PlayerToken
                  player={winner}
                  className={
                    winners.length === 1 ? "size-32" : winners.length <= 3 ? "size-24" : "size-16"
                  }
                />
              </motion.div>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-6xl text-balance">{names}</h1>
            <p className="text-muted-foreground">
              {plural(best, "point")} after {plural(view.settings.rounds, "round")}
            </p>
          </div>
        </div>
        <Scoreboard />
      </Screen>
    </>
  );
}

function FallingCards() {
  const [cards] = useState(() =>
    Array.from({ length: 22 }, (_, id) => ({
      id,
      left: `${Math.random() * 100}%`,
      width: `${1.4 + Math.random() * 1.3}rem`,
      delay: `${Math.random() * 1.8}s`,
      duration: `${3.2 + Math.random() * 2.4}s`,
      drift: `${(Math.random() - 0.5) * 30}vw`,
      spin: `${(Math.random() > 0.5 ? 1 : -1) * (420 + Math.random() * 600)}deg`,
    })),
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden motion-reduce:hidden">
      {cards.map(({ id, left, width, delay, duration, drift, spin }) => (
        <div
          key={id}
          className="absolute top-0 aspect-5/7 animate-flutter"
          style={
            {
              left,
              width,
              animationDelay: delay,
              animationDuration: duration,
              "--drift": drift,
              "--spin": spin,
            } as React.CSSProperties
          }
        >
          <CardBack />
        </div>
      ))}
    </div>
  );
}
