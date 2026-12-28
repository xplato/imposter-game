"use client";

import { LogOutIcon } from "lucide-react";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatCode, isCode, normalizeCode } from "@/game/code";
import type { GamePreview, GameView, GoneReason, Phase } from "@/game/protocol";
import { useRoom } from "@/hooks/use-room";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { formatList } from "@/lib/format";
import { seatFor } from "@/lib/profile";
import { ChatLayout } from "./chat-layout";
import { CluePhase } from "./clue-phase";
import { Wordmark } from "./eye";
import { Finished } from "./finished";
import { GameProvider } from "./game-context";
import { Lobby } from "./lobby";
import { CardBack } from "./playing-card";
import { PlayerToken } from "./player-token";
import { PlayersDialog } from "./players-dialog";
import { ProfileForm } from "./profile-form";
import { ResultPhase } from "./result-phase";
import { Screen } from "./screen";
import { VotePhase } from "./vote-phase";

const PHASES: Record<Phase, React.ComponentType> = {
  lobby: Lobby,
  clues: CluePhase,
  vote: VotePhase,
  result: ResultPhase,
  finished: Finished,
};

export function Room() {
  const { code: param } = useParams<{ code: string }>();
  const code = normalizeCode(decodeURIComponent(param));
  if (!isCode(code)) return <Gone reason="not-found" />;
  return <LiveRoom key={code} code={code} />;
}

function LiveRoom({ code }: { code: string }) {
  const { room, send } = useRoom(code);
  const { view, preview, gone, reconnecting } = room;
  const router = useRouter();

  useWakeLock(view !== null && view.phase !== "lobby" && view.phase !== "finished");
  useDocumentTitle(view);
  const screenKey = `${view?.phase}-${view?.round?.number}`;
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would try to call.
    scrollTo(0, 0);
  }, [screenKey]);
  useEffect(() => {
    if (gone === "left") router.replace("/");
  }, [gone, router]);

  if (gone) return gone === "left" ? <Dealing /> : <Gone reason={gone} />;

  let content = <Dealing />;
  if (view) {
    const PhaseScreen = PHASES[view.phase];
    const hasChat =
      view.settings.mode === "virtual" && view.phase !== "lobby" && view.phase !== "clues";
    // Keyed so each round and phase starts with fresh local state.
    const screen = <PhaseScreen key={screenKey} />;
    content = (
      <GameProvider view={view} send={send}>
        <Header>
          <span className="mr-2 text-sm font-medium text-muted-foreground tabular-nums">
            {view.phase !== "lobby" && formatCode(code)}
          </span>
          {view.hostId === view.you && view.phase !== "lobby" && <PlayersDialog />}
          <LeaveButton inGame={view.phase !== "lobby"} onLeave={() => send({ type: "leave" })} />
        </Header>
        <main className="flex flex-1 flex-col overflow-x-clip">
          {hasChat ? <ChatLayout>{screen}</ChatLayout> : screen}
        </main>
      </GameProvider>
    );
  } else if (preview) {
    content = (
      <>
        <Header />
        <main className="flex flex-1 flex-col">
          <JoinForm
            preview={preview}
            onJoin={(profile) => send({ type: "join", seat: seatFor(code), profile })}
          />
        </main>
      </>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {content}
      {reconnecting && (view || preview) && (
        <p
          role="status"
          className="fixed top-3 left-1/2 z-50 -translate-x-1/2 rounded-full bg-foreground px-4 py-1.5 text-sm font-medium text-background shadow-lg"
        >
          Reconnecting…
        </p>
      )}
    </MotionConfig>
  );
}

function Header({ children }: { children?: React.ReactNode }) {
  return (
    <header className="mx-auto flex h-16 w-full max-w-lg items-center gap-1 px-5 lg:max-w-5xl">
      <Link href="/" className="mr-auto rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <Wordmark />
      </Link>
      {children}
    </header>
  );
}

function LeaveButton({ inGame, onLeave }: { inGame: boolean; onLeave: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="ghost" size="icon" aria-label="Leave game" />}>
        <LogOutIcon />
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Leave this game?</AlertDialogTitle>
          <AlertDialogDescription>
            {inGame
              ? "You’ll lose your score, and the round may be called off."
              : "You can rejoin with the same code."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay</AlertDialogCancel>
          <AlertDialogAction onClick={onLeave}>Leave</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function JoinForm({
  preview,
  onJoin,
}: {
  preview: GamePreview;
  onJoin: React.ComponentProps<typeof ProfileForm>["onSubmit"];
}) {
  const { players, full, phase } = preview;
  if (full) {
    return (
      <Notice title="This game is full" body="Ask the host to make room, or start your own." />
    );
  }
  const names = players.slice(0, 3).map(({ name }) => name);
  if (players.length > 3) names.push(`${players.length - 3} more`);

  return (
    <Screen>
      <div className="flex flex-col items-center gap-2 text-center text-balance text-muted-foreground">
        {players.length > 0 && (
          <div className="flex -space-x-2">
            {players.map((player, i) => (
              <PlayerToken key={i} player={player} className="size-9" />
            ))}
          </div>
        )}
        <p>
          {players.length > 0
            ? `You’re joining ${formatList(names)}.`
            : "You’re the host. Pick a look, then invite your friends."}
          {phase !== "lobby" && phase !== "finished" && " They’ve started, so you’ll be in from the next round."}
        </p>
      </div>
      <ProfileForm
        others={players}
        submitLabel={players.length > 0 ? "Join game" : "Open the lobby"}
        onSubmit={onJoin}
      />
    </Screen>
  );
}

const GONE: Record<Exclude<GoneReason, "left">, { title: string; body: string }> = {
  "not-found": {
    title: "No game here",
    body: "Check the code. Games also close after three hours without any activity.",
  },
  removed: { title: "You’re out", body: "The host removed you from this game." },
  expired: { title: "This game has ended", body: "Start a new one whenever you like." },
};

function Gone({ reason }: { reason: Exclude<GoneReason, "left"> }) {
  return (
    <>
      <Header />
      <main className="flex flex-1 flex-col">
        <Notice {...GONE[reason]} />
      </main>
    </>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <Screen className="items-center justify-center text-center">
      <div className="flex flex-col items-center gap-6">
        <div className="aspect-5/7 w-28 rotate-6">
          <CardBack />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-5xl">{title}</h1>
          <p className="text-balance text-muted-foreground">{body}</p>
        </div>
        <Link href="/" className={buttonVariants({ size: "xl" })}>
          Back to the start
        </Link>
      </div>
    </Screen>
  );
}

export function Dealing() {
  return (
    <div className="grid flex-1 place-items-center" role="status">
      <span className="sr-only">Connecting</span>
      <div className="aspect-5/7 w-24 animate-pulse">
        <CardBack />
      </div>
    </div>
  );
}

function useDocumentTitle(view: GameView | null) {
  const myTurn = view?.round?.currentPlayerId === view?.you;
  const title = view?.phase === "clues" && myTurn ? "Your turn · Imposter" : null;
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
