"use client";

import { createContext, use, useMemo, type ReactNode } from "react";
import type { ClientMessage, GameView, PlayerView, RoundView } from "@/game/protocol";

interface Game {
  view: GameView;
  send: (message: ClientMessage) => void;
  me: PlayerView;
  isHost: boolean;
  /** Everyone who hasn't left. */
  players: PlayerView[];
  player: (id: string) => PlayerView | undefined;
}

const GameContext = createContext<Game | null>(null);

export function GameProvider({
  view,
  send,
  children,
}: {
  view: GameView;
  send: Game["send"];
  children: ReactNode;
}) {
  const game = useMemo<Game>(() => {
    const byId = new Map(view.players.map((player) => [player.id, player]));
    return {
      view,
      send,
      me: byId.get(view.you)!,
      isHost: view.hostId === view.you,
      players: view.players.filter((player) => !player.left),
      player: (id) => byId.get(id),
    };
  }, [view, send]);
  return <GameContext value={game}>{children}</GameContext>;
}

export function useGame(): Game {
  const game = use(GameContext);
  if (!game) throw new Error("useGame must be used inside a GameProvider");
  return game;
}

export function useRound(): RoundView {
  const { round } = useGame().view;
  if (!round) throw new Error("There is no round in progress");
  return round;
}
