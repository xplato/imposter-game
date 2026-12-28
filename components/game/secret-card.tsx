"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { RoundView } from "@/game/protocol";
import { cn } from "@/lib/utils";
import { CardBack, CardFace, CardWord, FlipCard } from "./playing-card";

const TAP_PEEK_MS = 3000;

function SecretFace({ round }: { round: RoundView }) {
  return (
    <CardFace>
      <CardWord>{round.role === "imposter" ? "Imposter" : (round.word ?? "")}</CardWord>
    </CardFace>
  );
}

function usePeek(onPeeked?: () => void) {
  const [open, setOpen] = useState(false);
  const show = () => setOpen(true);
  const hide = () => {
    if (open) onPeeked?.();
    setOpen(false);
  };
  return {
    open,
    handlers: {
      onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        show();
      },
      onPointerUp: hide,
      onPointerCancel: hide,
      onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
      onKeyDown: (event: React.KeyboardEvent) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        show();
      },
      onKeyUp: (event: React.KeyboardEvent) => {
        // Otherwise the browser turns the key press into a click as well.
        event.preventDefault();
        hide();
      },
      onBlur: hide,
      // Screen readers send a click with no pointer or key behind it.
      onClick: (event: React.MouseEvent) => {
        if (event.detail !== 0 || open) return;
        show();
        setTimeout(() => {
          setOpen(false);
          onPeeked?.();
        }, TAP_PEEK_MS);
      },
    },
  };
}

function Announce({ round, open }: { round: RoundView; open: boolean }) {
  const text =
    round.role === "imposter" ? "You are the imposter." : `The secret word is ${round.word}.`;
  return (
    <span role="status" className="sr-only">
      {open ? text : ""}
    </span>
  );
}

export function DealtCard({
  round,
  onPeeked,
  className,
}: {
  round: RoundView;
  onPeeked: () => void;
  className?: string;
}) {
  const { open, handlers } = usePeek(onPeeked);
  return (
    <>
      <button
        type="button"
        aria-label="Your card. Press and hold to look at it."
        className={cn(
          "no-callout cursor-pointer rounded-[9%/6.4%] outline-none focus-visible:ring-4 focus-visible:ring-ring/60",
          className,
        )}
        {...handlers}
      >
        <FlipCard faceUp={open} front={<SecretFace round={round} />} />
      </button>
      <Announce round={round} open={open} />
    </>
  );
}

export function PocketCard({ round }: { round: RoundView }) {
  const { open, handlers } = usePeek();
  return (
    <div className="relative">
      <AnimatePresence>
        {open && (
          <motion.div
            className="pointer-events-none absolute bottom-0 left-0 z-20 aspect-5/7 w-44 origin-bottom-left"
            initial={{ scale: 0.3, rotate: -10, opacity: 0 }}
            animate={{ scale: 1, rotate: -3, opacity: 1 }}
            exit={{ scale: 0.3, rotate: -10, opacity: 0, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 480, damping: 30 }}
          >
            <SecretFace round={round} />
          </motion.div>
        )}
      </AnimatePresence>
      <button
        type="button"
        aria-label="Your card. Press and hold to look at it."
        className="no-callout block aspect-5/7 w-12 -rotate-6 cursor-pointer rounded-md outline-none focus-visible:ring-4 focus-visible:ring-ring/60"
        {...handlers}
      >
        <CardBack />
      </button>
      <Announce round={round} open={open} />
    </div>
  );
}
