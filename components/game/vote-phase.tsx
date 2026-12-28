"use client";

import { CheckIcon } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PlayerView } from "@/game/protocol";
import { formatList } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGame, useRound } from "./game-context";
import { PlayerToken } from "./player-token";
import { Screen, Waiting } from "./screen";

export function VotePhase() {
  const { view, send, isHost, player } = useGame();
  const round = useRound();
  const [picked, setPicked] = useState<string | null>(round.yourVote);

  const suspects = round.order.map(player).filter((each) => each !== undefined);
  const waitingFor = suspects.filter(({ id }) => id !== view.you && !round.votedIds.includes(id));
  const suspect = suspects.find(({ id }) => id === picked);
  const canVote = round.role !== "spectator";
  const isIrl = view.settings.mode === "irl";

  return (
    <Screen
      footer={
        <div className="flex flex-col gap-2">
          {canVote && suspect && picked !== round.yourVote ? (
            <Button
              size="xl"
              className="w-full"
              onClick={() => send({ type: "vote", suspectId: suspect.id })}
            >
              Vote for {suspect.id === view.you ? "yourself" : suspect.name}
            </Button>
          ) : (
            <Waiting>
              {canVote && !round.yourVote
                ? "Pick a player to vote for."
                : `Waiting for ${formatList(waitingFor.map(({ name }) => name))}.`}
            </Waiting>
          )}
          {isHost && round.votedIds.length > 0 && (!canVote || round.yourVote) && (
            <Button variant="ghost" onClick={() => send({ type: "close-vote" })}>
              End the vote without them
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-2 text-center">
        <h1 className="font-display text-5xl">Who’s the imposter?</h1>
        <p className="text-muted-foreground">
          {isIrl ? "Talk it over, then vote." : "Talk it over in the chat, then vote."}
        </p>
      </div>
      <fieldset disabled={!canVote}>
        <legend className="sr-only">Suspects</legend>
        <div className="grid grid-cols-2 gap-3">
          {suspects.map((each) => (
            <Suspect
              key={each.id}
              suspect={each}
              picked={each.id === picked}
              hasVoted={round.votedIds.includes(each.id)}
              onPick={() => setPicked(each.id)}
            />
          ))}
        </div>
      </fieldset>
    </Screen>
  );
}

function Suspect({
  suspect,
  picked,
  hasVoted,
  onPick,
}: {
  suspect: PlayerView;
  picked: boolean;
  hasVoted: boolean;
  onPick: () => void;
}) {
  const { view } = useGame();
  const words = useRound()
    .clues.filter((clue) => clue.playerId === suspect.id && clue.text)
    .map((clue) => clue.text);

  return (
    <label
      className={cn(
        "relative flex cursor-pointer flex-col items-center gap-2 rounded-3xl bg-card px-3 pt-5 pb-4 text-center shadow-sm ring-2 ring-transparent transition-[box-shadow,scale] active:scale-[0.98]",
        "has-checked:ring-primary has-disabled:cursor-default has-focus-visible:ring-ring",
      )}
    >
      <input type="radio" name="suspect" className="sr-only" checked={picked} onChange={onPick} />
      <motion.span
        animate={picked ? { rotate: [0, -9, 8, -5, 0], scale: 1.08 } : { rotate: 0, scale: 1 }}
        transition={{ duration: 0.4 }}
      >
        <PlayerToken player={suspect} away={!suspect.connected} className="size-16" />
      </motion.span>
      <span className="max-w-full truncate font-semibold">
        {suspect.name}
        {suspect.id === view.you && <span className="text-muted-foreground"> (you)</span>}
      </span>
      {words.length > 0 && (
        <span className="text-sm text-balance text-muted-foreground wrap-anywhere">
          {words.join(", ")}
        </span>
      )}
      {hasVoted && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute top-3 right-3 grid size-6 place-items-center rounded-full bg-secondary"
        >
          <CheckIcon aria-label="Has voted" className="size-3.5" />
        </motion.span>
      )}
    </label>
  );
}
