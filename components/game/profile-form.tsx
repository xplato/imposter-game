"use client";

import { DicesIcon } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COLOR_IDS, COLORS, EMOJIS } from "@/game/appearance";
import { LIMITS } from "@/game/limits";
import { cleanText, type Profile } from "@/game/protocol";
import { loadProfile, randomAppearance, saveProfile } from "@/lib/profile";
import { PlayerToken } from "./player-token";
import { ActionBar } from "./screen";

export function ProfileForm({
  current,
  others = [],
  submitLabel,
  onSubmit,
}: {
  current?: Profile;
  /** Players whose looks a random pick should avoid. */
  others?: readonly Profile[];
  submitLabel: string;
  onSubmit: (profile: Profile) => void;
}) {
  const [profile, setProfile] = useState<Profile>(
    () => current ?? loadProfile() ?? { name: "", ...randomAppearance(others) },
  );
  const update = (changes: Partial<Profile>) => setProfile({ ...profile, ...changes });
  const name = cleanText(profile.name, LIMITS.nameLength);

  return (
    <form
      className="flex flex-1 flex-col gap-7"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name) return;
        const clean = { ...profile, name };
        saveProfile(clean);
        onSubmit(clean);
      }}
    >
      <div className="flex flex-col items-center gap-5">
        <div className="relative">
          <motion.div
            key={`${profile.color}${profile.emoji}`}
            initial={{ scale: 0.86, rotate: -6 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 15 }}
          >
            <PlayerToken player={profile} className="size-28" />
          </motion.div>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            aria-label="Pick a random look"
            className="absolute -right-3 -bottom-1 bg-card shadow-sm dark:bg-card"
            onClick={() => update(randomAppearance(others))}
          >
            <DicesIcon />
          </Button>
        </div>
        <Input
          aria-label="Your name"
          placeholder="Your name"
          required
          autoComplete="nickname"
          enterKeyHint="go"
          maxLength={LIMITS.nameLength}
          value={profile.name}
          onChange={(event) => update({ name: event.target.value })}
          className="font-display h-14 max-w-72 rounded-2xl bg-card text-center text-3xl shadow-sm placeholder:text-muted-foreground/60 md:text-3xl"
        />
      </div>

      <fieldset>
        <legend className="sr-only">Color</legend>
        <div className="mx-auto grid w-fit grid-cols-5 gap-x-4 gap-y-3 sm:grid-cols-10 sm:gap-x-2.5">
          {COLOR_IDS.map((id) => (
            <label
              key={id}
              title={COLORS[id].label}
              className="grid size-9 cursor-pointer place-items-center rounded-full ring-offset-3 ring-offset-background transition-[box-shadow,scale] active:scale-90 has-checked:ring-2 has-checked:ring-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring"
              style={{ backgroundColor: COLORS[id].fill }}
            >
              <input
                type="radio"
                name="color"
                className="sr-only"
                aria-label={COLORS[id].label}
                checked={profile.color === id}
                onChange={() => update({ color: id })}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="sr-only">Emoji</legend>
        <div className="grid grid-cols-6 gap-1 rounded-3xl bg-card p-2.5 shadow-sm sm:grid-cols-10">
          {EMOJIS.map((emoji) => (
            <label
              key={emoji}
              className="grid aspect-square cursor-pointer place-items-center rounded-2xl text-2xl transition-[background-color,scale] select-none hover:bg-muted active:scale-90 has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                name="emoji"
                className="sr-only"
                aria-label={emoji}
                checked={profile.emoji === emoji}
                onChange={() => update({ emoji })}
              />
              <span aria-hidden>{emoji}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <ActionBar className="mt-auto -mb-8">
        <Button type="submit" size="xl" className="w-full" disabled={!name}>
          {submitLabel}
        </Button>
      </ActionBar>
    </form>
  );
}
