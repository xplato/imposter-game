export const COLORS = {
  tomato: { label: "Tomato", fill: "#f0523d", ink: "#ffffff" },
  tangerine: { label: "Tangerine", fill: "#ff9a3d", ink: "#2b1206" },
  sunflower: { label: "Sunflower", fill: "#ffd23f", ink: "#2b2106" },
  lime: { label: "Lime", fill: "#a6d94a", ink: "#17240a" },
  fern: { label: "Fern", fill: "#2f9e6a", ink: "#ffffff" },
  lagoon: { label: "Lagoon", fill: "#35c4c4", ink: "#062424" },
  sky: { label: "Sky", fill: "#5aa9ff", ink: "#071a30" },
  cobalt: { label: "Cobalt", fill: "#3a55e0", ink: "#ffffff" },
  grape: { label: "Grape", fill: "#8a5be8", ink: "#ffffff" },
  bubblegum: { label: "Bubblegum", fill: "#ff8fc4", ink: "#330b1e" },
} as const;

export type ColorId = keyof typeof COLORS;

export const COLOR_IDS = Object.keys(COLORS) as ColorId[];

export const EMOJIS = [
  "🦊",
  "🐸",
  "🐙",
  "🦉",
  "🐝",
  "🦩",
  "🐢",
  "🦔",
  "🐧",
  "🦖",
  "🐌",
  "🦦",
  "🍄",
  "🌵",
  "🍋",
  "🥑",
  "🍒",
  "🥐",
  "🎩",
  "🎈",
  "🪩",
  "🎲",
  "🛸",
  "🪐",
  "👻",
  "🤖",
  "🧦",
  "🔮",
  "🕶️",
  "🫧",
] as const;

export type Emoji = (typeof EMOJIS)[number];

export function isColorId(value: unknown): value is ColorId {
  return typeof value === "string" && Object.hasOwn(COLORS, value);
}

export function isEmoji(value: unknown): value is Emoji {
  return (EMOJIS as readonly unknown[]).includes(value);
}
