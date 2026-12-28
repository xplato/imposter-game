"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const COLUMNS = 5;
const ROWS = 7;
const ODD_ONE_OUT = 3 * COLUMNS + 3;

const EYES = Array.from({ length: COLUMNS * ROWS }, (_, i) => ({
  x: 10 + (i % COLUMNS) * 10,
  y: 11.5 + Math.floor(i / COLUMNS) * 10.2,
  odd: i === ODD_ONE_OUT,
}));

export function CardBack({ className }: { className?: string }) {
  return (
    <div className={cn("card-stock bg-paper p-[5%]", className)}>
      <svg viewBox="0 0 60 84" className="size-full rounded-[7%/5%] bg-felt" aria-hidden>
        {EYES.map(({ x, y, odd }) => (
          <g key={`${x}-${y}`}>
            <ellipse cx={x} cy={y} rx="3.7" ry="2.7" fill="var(--paper)" />
            <circle cx={x + (odd ? 1.5 : -1.5)} cy={y} r="1.65" fill="var(--ink)" />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function CardFace({
  children,
  corner,
  className,
}: {
  children: ReactNode;
  corner?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("card-stock grid place-items-center bg-paper text-ink", className)}>
      {corner && (
        <>
          <span className="absolute top-[5%] left-[7%] text-[7cqw] leading-none">{corner}</span>
          <span className="absolute right-[7%] bottom-[5%] rotate-180 text-[7cqw] leading-none">
            {corner}
          </span>
        </>
      )}
      {children}
    </div>
  );
}

export function CardWord({ children, className }: { children: string; className?: string }) {
  const longest = Math.max(...children.split(" ").map((word) => word.length));
  const size = Math.min(23, 168 / longest);
  return (
    <span
      className={cn("font-display block px-[6%] text-center text-balance", className)}
      style={{ fontSize: `${size}cqw` }}
    >
      {children}
    </span>
  );
}

export function FlipCard({
  faceUp,
  front,
  back = <CardBack />,
  className,
}: {
  faceUp: boolean;
  front: ReactNode;
  back?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("perspective-card aspect-5/7", className)}>
      <motion.div
        className="relative size-full transform-3d"
        initial={false}
        animate={{ rotateY: faceUp ? 0 : 180 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
      >
        <div className="absolute inset-0 backface-hidden">{front}</div>
        <div className="absolute inset-0 rotate-y-180 backface-hidden">{back}</div>
      </motion.div>
    </div>
  );
}
