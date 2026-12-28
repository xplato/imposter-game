"use client";

import { SendHorizontalIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LIMITS } from "@/game/limits";
import { cleanText } from "@/game/protocol";
import { cn } from "@/lib/utils";
import { useGame } from "./game-context";
import { PlayerToken } from "./player-token";

export function Chat({ className }: { className?: string }) {
  const { view, send, player } = useGame();
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const text = cleanText(draft, LIMITS.chatLength);
  const latest = view.chat.at(-1)?.id;

  useEffect(() => {
    const list = listRef.current;
    list?.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [latest]);

  return (
    <section
      aria-label="Chat"
      className={cn("flex flex-col overflow-hidden rounded-3xl bg-card shadow-sm", className)}
    >
      <ol
        ref={listRef}
        aria-live="polite"
        className="flex flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain p-4"
      >
        {view.chat.length === 0 && (
          <li className="m-auto text-center text-balance text-muted-foreground">
            So, who sounded suspicious?
          </li>
        )}
        {view.chat.map((message, i) => {
          const author = player(message.playerId);
          const mine = message.playerId === view.you;
          const continues = view.chat[i - 1]?.playerId === message.playerId;
          return (
            <li
              key={message.id}
              className={cn("flex items-end gap-2", mine && "flex-row-reverse", continues && "-mt-1.5")}
            >
              {!mine && author && (
                <PlayerToken player={author} className={cn("size-7", continues && "invisible")} />
              )}
              <div className={cn("max-w-[80%]", mine && "text-right")}>
                {!mine && !continues && (
                  <p className="mb-0.5 px-1 text-xs text-muted-foreground">
                    {author?.name ?? "Someone"}
                  </p>
                )}
                <p
                  className={cn(
                    "inline-block rounded-2xl px-3 py-1.5 text-left wrap-anywhere",
                    mine ? "bg-primary text-primary-foreground" : "bg-secondary",
                  )}
                >
                  {message.text}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <form
        className="flex gap-2 border-t p-2.5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text) return;
          send({ type: "chat", text });
          setDraft("");
        }}
      >
        <Input
          aria-label="Message"
          placeholder="Message"
          autoComplete="off"
          enterKeyHint="send"
          maxLength={LIMITS.chatLength}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          className="h-10"
        />
        <Button type="submit" size="icon-lg" aria-label="Send message" disabled={!text}>
          <SendHorizontalIcon />
        </Button>
      </form>
    </section>
  );
}
