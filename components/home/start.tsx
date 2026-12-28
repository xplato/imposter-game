"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CODE_LENGTH, formatCode, isCode, normalizeCode } from "@/game/code";

export function Start() {
  const router = useRouter();
  const [creating, startCreating] = useTransition();
  const [input, setInput] = useState("");
  const [invalid, setInvalid] = useState(false);

  const host = () =>
    startCreating(async () => {
      try {
        const response = await fetch("/api/games", { method: "POST" });
        const body = (await response.json()) as { code?: string; error?: string };
        if (body.code) router.push(`/play/${body.code}`);
        else toast(body.error ?? "Couldn’t start a game. Please try again.");
      } catch {
        toast("Couldn’t start a game. Check your connection and try again.");
      }
    });

  const join = (event: React.FormEvent) => {
    event.preventDefault();
    const code = normalizeCode(input);
    if (isCode(code)) router.push(`/play/${code}`);
    else setInvalid(true);
  };

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <Button
        size="xl"
        disabled={creating}
        onClick={host}
        className="bg-paper text-ink hover:bg-paper/90 focus-visible:ring-white/60 disabled:opacity-80"
      >
        {creating && <LoaderCircleIcon className="animate-spin" />}
        {creating ? "Setting the table" : "Host a game"}
      </Button>
      <form onSubmit={join} noValidate className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Input
            aria-label="Game code"
            aria-invalid={invalid}
            aria-describedby={invalid ? "code-error" : undefined}
            placeholder="Got a code?"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="go"
            value={input}
            onChange={(event) => {
              const { value } = event.target;
              const code = normalizeCode(value);
              // Tidy up once it's complete, including when someone pastes the whole link.
              setInput(code.length === CODE_LENGTH && isCode(code) ? formatCode(code) : value);
              setInvalid(false);
            }}
            className="h-14 rounded-full border-white/25 bg-black/15 px-6 text-lg text-white uppercase placeholder:text-white/80 placeholder:normal-case focus-visible:border-white focus-visible:ring-white/40 aria-invalid:border-white aria-invalid:ring-white/40 md:text-lg dark:aria-invalid:border-white"
          />
          <Button
            type="submit"
            size="xl"
            className="bg-ink text-white hover:bg-ink/85 focus-visible:ring-white/60"
          >
            Join
          </Button>
        </div>
        {invalid && (
          <p id="code-error" role="alert" className="px-6 text-sm">
            Codes are 8 characters long, like{" "}
            <span className="whitespace-nowrap">K7QP-M2XA</span>.
          </p>
        )}
      </form>
    </div>
  );
}
