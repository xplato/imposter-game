"use client";

import { useState, type ReactNode } from "react";
import type { Phase } from "@/game/protocol";
import { cn } from "@/lib/utils";
import { Chat } from "./chat";
import { useGame } from "./game-context";

type Tab = "game" | "chat";

const GAME_LABEL: Partial<Record<Phase, string>> = {
  vote: "Vote",
  result: "Result",
  finished: "Scores",
};

export function ChatLayout({ children }: { children: ReactNode }) {
  const { view } = useGame();
  const [choice, setChoice] = useState<{ phase: Phase; tab: Tab }>({
    phase: view.phase,
    tab: "game",
  });
  // A choice only lasts for the phase it was made in, so nobody chats through the reveal.
  const tab = choice.phase === view.phase ? choice.tab : "game";

  const latest = view.chat.at(-1)?.id ?? 0;
  const [readUpTo, setReadUpTo] = useState(0);
  if (tab === "chat" && readUpTo !== latest) setReadUpTo(latest);
  const unread = view.chat.filter(
    ({ id, playerId }) => id > readUpTo && playerId !== view.you,
  ).length;

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: "game", label: GAME_LABEL[view.phase] ?? "Game" },
    { id: "chat", label: "Chat", badge: unread },
  ];

  return (
    <div className="flex flex-1 flex-col lg:mx-auto lg:grid lg:w-full lg:max-w-5xl lg:grid-cols-[1fr_24rem] lg:gap-6">
      <div className="mx-auto flex w-full max-w-lg px-5 lg:hidden">
        <div className="flex w-full rounded-full bg-muted p-1">
          {tabs.map(({ id, label, badge }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setChoice({ phase: view.phase, tab: id })}
              className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm dark:aria-pressed:bg-foreground/15"
            >
              {label}
              {badge ? (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
                  {badge}
                  <span className="sr-only"> unread</span>
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>
      <div className={cn("flex flex-1 flex-col", tab === "chat" && "max-lg:hidden")}>
        {children}
      </div>
      <div
        className={cn(
          "mx-auto h-[calc(100dvh-7.5rem)] w-full max-w-lg px-5 pt-4 pb-5 lg:sticky lg:top-0 lg:h-[calc(100dvh-4rem)] lg:px-0 lg:pt-2",
          tab === "game" && "max-lg:hidden",
        )}
      >
        <Chat className="h-full" />
      </div>
    </div>
  );
}
