"use client";

import { motion } from "motion/react";
import { useId } from "react";

export function Segmented<T extends string | number>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <fieldset className="flex items-center justify-between gap-4">
      <legend className="float-left font-medium">{legend}</legend>
      <div className="flex rounded-full bg-muted p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative grid h-9 min-w-10 cursor-pointer place-items-center rounded-full px-3 font-medium text-muted-foreground transition-colors has-checked:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name={id}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.value === value && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-full bg-card shadow-sm dark:bg-foreground/15"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative tabular-nums">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
