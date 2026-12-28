"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LIMITS } from "@/game/limits";
import type { PlayerView, RoundResult } from "@/game/protocol";
import { formatList, plural } from "@/lib/format";
import { ClueBoard } from "./clue-board";
import { useGame, useRound } from "./game-context";
import { CardFace, CardWord, FlipCard } from "./playing-card";
import { PlayerToken } from "./player-token";
import { Scoreboard } from "./scoreboard";
import { Screen, Waiting } from "./screen";

const SUSPENSE_MS = 1900;

export function ResultPhase() {
  const { result } = useRound();
  if (!result) return null;
  return result.outcome === "void" ? <CalledOff result={result} /> : <Reveal result={result} />;
}

function CalledOff({ result }: { result: RoundResult }) {
  const { player } = useGame();
  const imposter = player(result.imposterId);
  return (
    <Screen footer={<NextStep />}>
      <div className="flex flex-col gap-2 pt-8 text-center">
        <h1 className="font-display text-5xl">Round called off</h1>
        <p className="text-balance text-muted-foreground">
          {imposter?.left
            ? `${imposter.name} left, and they were the imposter. This round won’t count.`
            : "Too many people left to keep going. This round won’t count."}
        </p>
      </div>
      <Scoreboard />
    </Screen>
  );
}

function Reveal({ result }: { result: RoundResult }) {
  const { view, player } = useGame();
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setRevealed(true), SUSPENSE_MS);
    return () => clearTimeout(timer);
  }, []);

  const imposter = player(result.imposterId);
  if (!imposter) return null;
  const sacrificed = result.votes[imposter.id] === imposter.id;

  return (
    <Screen footer={revealed && <NextStep />}>
      <div className="flex flex-col items-center gap-6 pt-2 text-center">
        <h1 className="font-display relative z-10 grid min-h-[1.9em] place-items-center text-5xl text-balance" aria-live="polite">
          {revealed ? headline(result, imposter, view.you) : "The imposter was…"}
        </h1>
        <div className="relative">
          {revealed && sacrificed && <Rays />}
          <motion.div
            className="relative"
            initial={{ rotate: 0, scale: 0.94 }}
            animate={
              revealed
                ? { rotate: 0, scale: 1 }
                : { rotate: [0, -2.5, 2.5, -3.5, 3.5, -4.5, 4.5, 0], scale: 1 }
            }
            transition={revealed ? { type: "spring" } : { duration: SUSPENSE_MS / 1000 }}
          >
            <FlipCard
              faceUp={revealed}
              className="w-48"
              front={
                <CardFace>
                  <div className="flex w-full flex-col items-center gap-[7cqw]">
                    <div className="relative">
                      {revealed && sacrificed && <Halo />}
                      <PlayerToken player={imposter} className="size-[46cqw]" />
                    </div>
                    <CardWord>{imposter.name}</CardWord>
                  </div>
                </CardFace>
              }
            />
          </motion.div>
        </div>
      </div>

      <AnimatePresence>
        {revealed && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.4 }}
            className="relative z-10 flex flex-col gap-8"
          >
            <div className="flex flex-col items-center gap-3 text-center text-balance">
              <p className="text-lg">
                The word was <strong className="font-semibold">{result.word}</strong>.{" "}
                {pointsLine(result, imposter, view.you)}
              </p>
              {sacrificed && (
                <motion.p
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 1, type: "spring", stiffness: 300, damping: 14 }}
                  className="rounded-2xl bg-honor px-4 py-2.5 font-medium text-ink"
                >
                  {sacrificeLine(result, imposter, view.you)}
                </motion.p>
              )}
            </div>
            <Votes result={result} />
            {view.settings.mode === "virtual" && (
              <section aria-label="What everyone said">
                <ClueBoard highlightId={imposter.id} />
              </section>
            )}
            <section aria-label="Scores">
              <Scoreboard gained={result.points} />
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  );
}

function headline(result: RoundResult, imposter: PlayerView, you: string): string {
  const isMe = imposter.id === you;
  if (result.outcome === "caught") return isMe ? "You’ve been caught" : `Caught ${imposter.name}!`;
  return isMe ? "You got away with it" : `${imposter.name} got away with it`;
}

function pointsLine(result: RoundResult, imposter: PlayerView, you: string): string {
  const isMe = imposter.id === you;
  if (result.outcome === "caught") return "Everyone else gets a point.";
  const points = result.points[imposter.id] ?? 0;
  const who = isMe ? "You get" : `${imposter.name} gets`;
  return points > 1 ? `${who} ${points} points for bluffing first.` : `${who} a point.`;
}

function sacrificeLine(result: RoundResult, imposter: PlayerView, you: string): string {
  const isMe = imposter.id === you;
  if (result.outcome === "caught") {
    return isMe
      ? "You voted for yourself. How noble."
      : `A noble sacrifice: ${imposter.name} voted for themselves.`;
  }
  return isMe
    ? "You voted for yourself and still got away with it."
    : `${imposter.name} even voted for themselves. Nobody listened.`;
}

function Halo() {
  return (
    <motion.svg
      viewBox="0 0 60 22"
      aria-hidden
      className="absolute -top-[13cqw] left-1/2 z-10 w-[40cqw] -translate-x-1/2 overflow-visible"
      initial={{ y: -90, opacity: 0, rotate: -24 }}
      animate={{ y: 0, opacity: 1, rotate: [-24, 9, -5, 2, 0] }}
      transition={{
        delay: 0.55,
        y: { delay: 0.55, type: "spring", stiffness: 150, damping: 11 },
        rotate: { delay: 0.55, duration: 1.3 },
      }}
    >
      <ellipse cx="30" cy="11" rx="26" ry="7.5" fill="none" stroke="var(--honor)" strokeWidth="5.5" />
      <path
        d="M10 7.2C16 4.6 24 3.6 32 3.7"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.75"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

const RAY_COUNT = 14;

function Rays() {
  return (
    <motion.svg
      viewBox="-100 -100 200 200"
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-1/2 size-[27rem] max-w-[100vw] -translate-1/2 mask-radial-from-40% mask-radial-to-68%"
      initial={{ scale: 0.3, opacity: 0 }}
      animate={{ scale: 1, opacity: 1, rotate: 60 }}
      transition={{
        delay: 0.6,
        scale: { delay: 0.6, type: "spring", stiffness: 90, damping: 15 },
        rotate: { duration: 40, ease: "linear", repeat: Infinity, repeatType: "loop" },
      }}
    >
      {Array.from({ length: RAY_COUNT }, (_, i) => (
        <path
          key={i}
          d="M0 0L-7 -98L7 -98Z"
          transform={`rotate(${(360 / RAY_COUNT) * i})`}
          fill="var(--honor)"
          fillOpacity="0.45"
        />
      ))}
    </motion.svg>
  );
}

function Votes({ result }: { result: RoundResult }) {
  const { player } = useGame();
  const bySuspect = new Map<string, PlayerView[]>();
  for (const [voterId, suspectId] of Object.entries(result.votes)) {
    const voter = player(voterId);
    if (voter) bySuspect.set(suspectId, [...(bySuspect.get(suspectId) ?? []), voter]);
  }
  const rows = [...bySuspect].sort(([, a], [, b]) => b.length - a.length);
  const confused = Object.entries(result.votes)
    .filter(([voterId, suspectId]) => voterId === suspectId && voterId !== result.imposterId)
    .map(([voterId]) => player(voterId)?.name ?? "");

  return (
    <section aria-label="Votes" className="flex flex-col gap-3 rounded-3xl bg-card p-4 shadow-sm">
      <ul className="flex flex-col gap-3">
        {rows.map(([suspectId, voters]) => (
          <li key={suspectId} className="flex items-center gap-3">
            <span className="w-24 shrink-0 truncate font-medium">{player(suspectId)?.name}</span>
            <span className="flex flex-1 flex-wrap gap-1">
              {voters.map((voter) => (
                <PlayerToken key={voter.id} player={voter} className="size-7" />
              ))}
              <span className="sr-only">voted for by {formatList(voters.map((v) => v.name))}</span>
            </span>
            <span className="text-sm text-muted-foreground">{plural(voters.length, "vote")}</span>
          </li>
        ))}
      </ul>
      {confused.length > 0 && (
        <p className="border-t pt-3 text-sm text-muted-foreground">
          {formatList(confused)} voted for {confused.length === 1 ? "themselves" : "themselves too"}
          , despite being innocent.
        </p>
      )}
    </section>
  );
}

function NextStep() {
  const { view, send, isHost, players, player } = useGame();
  const { number, result } = useRound();
  const redo = result?.outcome === "void";
  const isLast = !redo && number >= view.settings.rounds;
  const enough = players.filter(({ connected }) => connected).length >= LIMITS.minPlayers;

  if (!isHost) {
    return (
      <Waiting>
        {player(view.hostId)?.name} will {isLast ? "show the final scores" : "deal the next round"}.
      </Waiting>
    );
  }
  if (!isLast && !enough) {
    return (
      <div className="flex flex-col gap-2">
        <Waiting>You need {LIMITS.minPlayers} players here to deal another round.</Waiting>
        <Button variant="secondary" size="xl" onClick={() => send({ type: "again" })}>
          Back to the lobby
        </Button>
      </div>
    );
  }
  return (
    <Button size="xl" className="w-full" onClick={() => send({ type: "next" })}>
      {isLast ? "Final scores" : redo ? "Deal it again" : "Next round"}
    </Button>
  );
}
