"use client";

import { UsersIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useGame } from "./game-context";
import { PlayerToken } from "./player-token";

export function PlayersDialog() {
  const { view, send, players } = useGame();
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="ghost" size="icon" aria-label="Manage players" />}>
        <UsersIcon />
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Players</DialogTitle>
          <DialogDescription>
            Removing the imposter in the middle of a round calls it off.
          </DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-[60dvh] flex-col gap-2 overflow-y-auto">
          {players.map((player) => (
            <li key={player.id} className="flex h-10 items-center gap-3">
              <PlayerToken player={player} away={!player.connected} className="size-9" />
              <span className="truncate font-medium">{player.name}</span>
              {!player.connected && <span className="text-sm text-muted-foreground">away</span>}
              {player.id === view.you ? (
                <span className="ml-auto text-sm text-muted-foreground">you</span>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  className="ml-auto"
                  onClick={() => send({ type: "remove", playerId: player.id })}
                >
                  Remove<span className="sr-only"> {player.name}</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
