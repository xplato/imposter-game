"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { CardFace, CardWord, FlipCard } from "@/components/game/playing-card";

const HANDS = [
  { word: "Beach", imposter: 2 },
  { word: "Pirate", imposter: 0 },
  { word: "Karaoke", imposter: 3 },
  { word: "Volcano", imposter: 1 },
  { word: "Penguin", imposter: 2 },
];

const TILTS = [-5, 3, -2.5, 6];

const SHOWN_MS = 4200;
const HIDDEN_MS = 900;

export function DealtCards() {
  const [hand, setHand] = useState(0);
  const [faceUp, setFaceUp] = useState(true);
  const still = useReducedMotion();

  useEffect(() => {
    if (still) return;
    const timer = setTimeout(
      () => {
        // Swap the words while nobody can see them.
        if (!faceUp) setHand((current) => (current + 1) % HANDS.length);
        setFaceUp(!faceUp);
      },
      faceUp ? SHOWN_MS : HIDDEN_MS,
    );
    return () => clearTimeout(timer);
  }, [faceUp, still]);

  const { word, imposter } = HANDS[hand];
  return (
    <div
      role="img"
      aria-label="Four cards. Three show the same word, and one says Imposter."
      className="mx-auto grid w-full max-w-md grid-cols-4 gap-2 lg:max-w-104 lg:grid-cols-2 lg:gap-5"
    >
      {TILTS.map((rotate, i) => (
        <motion.div
          key={i}
          initial={false}
          animate={{ rotate }}
          whileHover={{ rotate: 0, scale: 1.05 }}
          transition={{ type: "spring", stiffness: 400, damping: 20 }}
        >
          <FlipCard
            faceUp={faceUp}
            front={
              <CardFace>
                <CardWord>{i === imposter ? "Imposter" : word}</CardWord>
              </CardFace>
            }
          />
        </motion.div>
      ))}
    </div>
  );
}
