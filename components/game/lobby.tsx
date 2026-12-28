"use client";

import {
  CheckIcon,
  CopyIcon,
  CrownIcon,
  MessagesSquareIcon,
  PencilIcon,
  ShareIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatCode } from "@/game/code";
import { LIMITS } from "@/game/limits";
import type { Mode, PlayerView, Settings } from "@/game/protocol";
import { formatList, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGame } from "./game-context";
import { PlayerToken } from "./player-token";
import { ProfileForm } from "./profile-form";
import { Screen, Waiting } from "./screen";
import { Segmented } from "./segmented";

export function Lobby() {
  const { view, send, me, isHost, players, player } = useGame();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <Screen>
        <ProfileForm
          current={me}
          others={players.filter(({ id }) => id !== me.id)}
          submitLabel="Save"
          onSubmit={(profile) => {
            send({ type: "profile", profile });
            setEditing(false);
          }}
        />
      </Screen>
    );
  }

  const here = players.filter(({ connected }) => connected);
  const away = players.filter(({ connected }) => !connected);
  const missing = LIMITS.minPlayers - here.length;

  return (
    <Screen
      footer={
        isHost ? (
          <Button
            size="xl"
            className="w-full"
            disabled={missing > 0}
            onClick={() => send({ type: "start" })}
          >
            {missing > 0 ? `Waiting for ${plural(missing, "more player")}` : "Deal the cards"}
          </Button>
        ) : (
          <Waiting>{player(view.hostId)?.name} will start when everyone’s here.</Waiting>
        )
      }
    >
      <Invite code={view.code} />

      <section aria-label="Players" className="flex flex-col gap-5">
        <ul className="grid grid-cols-4 gap-x-2 gap-y-5 sm:grid-cols-5">
          <AnimatePresence mode="popLayout">
            {players.map((each) => (
              <Seat key={each.id} player={each} onEdit={() => setEditing(true)} />
            ))}
            {Array.from({ length: Math.max(0, LIMITS.minPlayers - players.length) }, (_, i) => (
              <motion.li
                key={`empty-${i}`}
                exit={{ opacity: 0 }}
                aria-hidden
                className="mx-auto size-16 rounded-full border-2 border-dashed"
              />
            ))}
          </AnimatePresence>
        </ul>
        {away.length > 0 && (
          <p className="text-center text-sm text-muted-foreground">
            {formatList(away.map(({ name }) => name))} {away.length === 1 ? "isn’t" : "aren’t"}{" "}
            connected and will sit out until they’re back.
          </p>
        )}
      </section>

      {isHost ? <HostSettings settings={view.settings} /> : <SettingsSummary {...view.settings} />}
    </Screen>
  );
}

function Invite({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      toast("Couldn’t copy that. You can still read out the code.");
      return false;
    }
  };

  const copyCode = async () => {
    if (!(await copy(formatCode(code)))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const shareLink = async () => {
    const url = `${location.origin}/play/${code}`;
    // Desktop share sheets are clumsy, so only use them where they're the norm.
    if ("share" in navigator && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title: "Imposter", text: "Join my game of Imposter", url }).catch(() => {});
    } else if (await copy(url)) {
      toast("Link copied");
    }
  };

  return (
    <section
      aria-label="Invite"
      className="flex flex-col items-center gap-4 rounded-4xl bg-felt px-5 pt-6 pb-5 text-white"
    >
      <button
        type="button"
        onClick={copyCode}
        aria-label={`Game code ${formatCode(code)}. Copy it.`}
        className="font-display flex cursor-pointer items-center gap-3 rounded-2xl px-2 text-[clamp(2.75rem,14vw,4.25rem)] tracking-wide outline-none focus-visible:ring-3 focus-visible:ring-white/70"
      >
        {formatCode(code)}
      </button>
      <div className="flex gap-2">
        <Button
          size="lg"
          className="bg-paper text-ink hover:bg-paper/90"
          onClick={shareLink}
        >
          <ShareIcon /> Share link
        </Button>
        <Button
          size="lg"
          className="bg-black/15 text-white hover:bg-black/25"
          onClick={copyCode}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy code"}
        </Button>
      </div>
    </section>
  );
}

function Seat({ player, onEdit }: { player: PlayerView; onEdit: () => void }) {
  const { view, send, isHost } = useGame();
  const isMe = player.id === view.you;
  return (
    <motion.li
      layout
      initial={{ scale: 0, rotate: -40 }}
      animate={{ scale: 1, rotate: 0 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 20 }}
      className="flex min-w-0 flex-col items-center gap-1.5"
    >
      <div className="relative">
        <PlayerToken player={player} away={!player.connected} className="size-16" />
        {isMe && (
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Change how you look"
            className="absolute -right-2 -bottom-1 bg-card shadow-sm dark:bg-card"
            onClick={onEdit}
          >
            <PencilIcon />
          </Button>
        )}
        {isHost && !isMe && (
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Remove ${player.name}`}
            className="absolute -right-2 -bottom-1 bg-card shadow-sm dark:bg-card"
            onClick={() => send({ type: "remove", playerId: player.id })}
          >
            <XIcon />
          </Button>
        )}
      </div>
      <span className="flex max-w-full items-center gap-1 text-sm font-medium">
        {player.id === view.hostId && (
          <CrownIcon aria-label="Host" className="size-3.5 shrink-0 text-honor" fill="currentColor" />
        )}
        <span className="truncate">{player.name}</span>
      </span>
    </motion.li>
  );
}

const MODES: { value: Mode; label: string; hint: string; icon: typeof UsersIcon }[] = [
  { value: "irl", label: "In person", hint: "Say your words out loud", icon: UsersIcon },
  {
    value: "virtual",
    label: "Online",
    hint: "Type your words, then chat",
    icon: MessagesSquareIcon,
  },
];

const range = (min: number, max: number) =>
  Array.from({ length: max - min + 1 }, (_, i) => ({ value: min + i, label: `${min + i}` }));

function HostSettings({ settings }: { settings: Settings }) {
  const { send } = useGame();
  const update = (changes: Partial<Settings>) =>
    send({ type: "settings", settings: { ...settings, ...changes } });

  return (
    <section aria-label="Settings" className="flex flex-col gap-4">
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="sr-only">Where are you playing?</legend>
        {MODES.map(({ value, label, hint, icon: Icon }) => (
          <label
            key={value}
            className={cn(
              "flex cursor-pointer flex-col gap-0.5 rounded-3xl bg-card p-4 shadow-sm ring-2 ring-transparent transition-shadow",
              "has-checked:ring-primary has-focus-visible:ring-ring",
            )}
          >
            <input
              type="radio"
              name="mode"
              className="sr-only"
              checked={settings.mode === value}
              onChange={() => update({ mode: value })}
            />
            <Icon className="mb-2 size-5 text-primary" />
            <span className="font-semibold">{label}</span>
            <span className="text-sm text-muted-foreground">{hint}</span>
          </label>
        ))}
      </fieldset>
      <Segmented
        legend="Rounds"
        options={range(LIMITS.minRounds, LIMITS.maxRounds)}
        value={settings.rounds}
        onChange={(rounds) => update({ rounds })}
      />
      <Segmented
        legend="Words each, per round"
        options={range(LIMITS.minCluesPerPlayer, LIMITS.maxCluesPerPlayer)}
        value={settings.cluesPerPlayer}
        onChange={(cluesPerPlayer) => update({ cluesPerPlayer })}
      />
    </section>
  );
}

function SettingsSummary({ mode, rounds, cluesPerPlayer }: Settings) {
  return (
    <p className="text-center text-muted-foreground">
      {mode === "irl" ? "Playing in person" : "Playing online"}: {plural(rounds, "round")},{" "}
      {plural(cluesPerPlayer, "word")} each.
    </p>
  );
}
