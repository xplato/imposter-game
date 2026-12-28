"use client";

import { SendHorizontalIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LIMITS } from "@/game/limits";
import { cleanText } from "@/game/protocol";
import { ClueBoard } from "./clue-board";
import { useGame, useRound } from "./game-context";
import { PlayerToken } from "./player-token";
import { Screen, Waiting } from "./screen";
import { DealtCard, PocketCard } from "./secret-card";

export function CluePhase() {
  const { view } = useGame();
  const round = useRound();
  // A round that's called off gets redealt under the same number, so key on the deal.
  const deal = `${round.number}:${round.order.join()}`;
  const [readyFor, setReadyFor] = useState<string | null>(null);

  const isMyTurn = round.currentPlayerId === view.you;
  useEffect(() => {
    if (isMyTurn) navigator.vibrate?.(60);
  }, [isMyTurn]);

  if (round.role !== "spectator" && readyFor !== deal) {
    return <Deal key={deal} onReady={() => setReadyFor(deal)} />;
  }
  return <Table />;
}

function Deal({ onReady }: { onReady: () => void }) {
  const { view, player } = useGame();
  const round = useRound();
  const [peeked, setPeeked] = useState(false);
  const starter = round.order[0];

  return (
    <Screen
      className="items-center justify-center text-center"
      footer={
        peeked ? (
          <Button size="xl" className="w-full" onClick={onReady}>
            Got it
          </Button>
        ) : (
          <Waiting>Don’t let anyone see it.</Waiting>
        )
      }
    >
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-4xl">
          Round {round.number} of {view.settings.rounds}
        </h1>
        <p className="text-muted-foreground">
          {starter === view.you ? "You go first." : `${player(starter)?.name} goes first.`}
        </p>
      </div>
      <motion.div
        initial={{ y: -560, rotate: -28 }}
        animate={{ y: 0, rotate: -2 }}
        transition={{ type: "spring", stiffness: 130, damping: 17 }}
      >
        <DealtCard round={round} onPeeked={() => setPeeked(true)} className="w-56" />
      </motion.div>
      <p className="font-medium">Hold the card to look at it</p>
    </Screen>
  );
}

function Table() {
  const { view, send, isHost, player } = useGame();
  const round = useRound();
  const speaker = round.currentPlayerId ? player(round.currentPlayerId) : undefined;
  if (!speaker) return null;

  const isMyTurn = speaker.id === view.you;
  const isIrl = view.settings.mode === "irl";
  const turn = round.clues.length;

  return (
    <Screen
      footer={
        <div className="flex items-end gap-4">
          {round.role !== "spectator" && <PocketCard round={round} />}
          <div className="min-w-0 flex-1">
            {isMyTurn ? (
              isIrl ? (
                <Button
                  key={turn}
                  size="xl"
                  className="w-full"
                  onClick={() => send({ type: "clue", turn, text: null })}
                >
                  I said my word
                </Button>
              ) : (
                <ClueInput key={turn} turn={turn} />
              )
            ) : (
              <Waiting>
                {round.role === "spectator"
                  ? "You’re watching. You’ll be dealt in next round."
                  : isIrl
                    ? `Listen for ${speaker.name}’s word.`
                    : `${speaker.name} is thinking…`}
              </Waiting>
            )}
          </div>
        </div>
      }
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-4 text-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={turn}
            initial={{ x: 90, opacity: 0, rotate: 14 }}
            animate={{ x: 0, opacity: 1, rotate: 0 }}
            exit={{ x: -90, opacity: 0, rotate: -14 }}
            transition={{ type: "spring", stiffness: 300, damping: 26 }}
            className="flex flex-col items-center gap-5"
          >
            <PlayerToken player={speaker} away={!speaker.connected} className="size-32" />
            <h1 className="font-display text-5xl text-balance" aria-live="polite">
              {isMyTurn ? "Your turn" : `${speaker.name}’s turn`}
            </h1>
          </motion.div>
        </AnimatePresence>
        {isMyTurn && (
          <p className="max-w-xs text-balance text-muted-foreground">
            {isIrl
              ? "Say one word out loud that hints at the secret word."
              : "Give one word that hints at the secret word."}
          </p>
        )}
        {isHost && !isMyTurn && (
          <Button variant="ghost" size="sm" onClick={() => send({ type: "skip", turn })}>
            Skip {speaker.name}
          </Button>
        )}
      </div>
      <ClueBoard highlightId={speaker.id} />
    </Screen>
  );
}

function ClueInput({ turn }: { turn: number }) {
  const { send } = useGame();
  const [text, setText] = useState("");
  const clue = cleanText(text, LIMITS.clueLength);

  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (clue) send({ type: "clue", turn, text: clue });
      }}
    >
      <Input
        autoFocus
        aria-label="Your word"
        placeholder="Your word"
        autoComplete="off"
        enterKeyHint="send"
        maxLength={LIMITS.clueLength}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="h-14 rounded-full bg-card px-5 text-lg shadow-sm md:text-lg"
      />
      <Button type="submit" aria-label="Send" size="icon" className="size-14" disabled={!clue}>
        <SendHorizontalIcon className="size-5" />
      </Button>
    </form>
  );
}
