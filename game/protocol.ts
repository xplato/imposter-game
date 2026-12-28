import { isColorId, isEmoji, type ColorId, type Emoji } from "./appearance";
import { LIMITS } from "./limits";

export type Mode = "irl" | "virtual";

export interface Settings {
  mode: Mode;
  rounds: number;
  cluesPerPlayer: number;
}

export interface Profile {
  name: string;
  color: ColorId;
  emoji: Emoji;
}

export type Phase = "lobby" | "clues" | "vote" | "result" | "finished";

export interface PlayerView extends Profile {
  id: string;
  score: number;
  connected: boolean;
  /** Left mid-round. Kept only so the round they were in still makes sense. */
  left: boolean;
}

export interface Clue {
  playerId: string;
  /** The typed word. Null in IRL mode, or when the host skipped the player. */
  text: string | null;
  skipped: boolean;
}

export interface RoundResult {
  /** "void" means the round was called off, e.g. because the imposter left. */
  outcome: "caught" | "escaped" | "void";
  imposterId: string;
  word: string;
  /** voter id -> suspect id */
  votes: Record<string, string>;
  /** player id -> points won this round */
  points: Record<string, number>;
}

export type Role = "innocent" | "imposter" | "spectator";

export interface RoundView {
  number: number;
  role: Role;
  /** Only ever set for innocents. Everyone else learns it from `result`. */
  word: string | null;
  /** Player ids, in speaking order. */
  order: string[];
  clues: Clue[];
  currentPlayerId: string | null;
  votedIds: string[];
  yourVote: string | null;
  result: RoundResult | null;
}

export interface ChatMessage {
  id: number;
  playerId: string;
  text: string;
}

export interface GameView {
  code: string;
  you: string;
  hostId: string;
  settings: Settings;
  phase: Phase;
  players: PlayerView[];
  round: RoundView | null;
  chat: ChatMessage[];
}

export interface GamePreview {
  mode: Mode;
  phase: Phase;
  full: boolean;
  players: Profile[];
}

export type GoneReason = "not-found" | "removed" | "left" | "expired";

export type ServerMessage =
  | { type: "preview"; preview: GamePreview }
  | { type: "state"; view: GameView }
  | { type: "error"; message: string }
  | { type: "gone"; reason: GoneReason };

export type ClientMessage =
  | { type: "hello"; seat: string }
  | { type: "join"; seat: string; profile: Profile }
  | { type: "profile"; profile: Profile }
  | { type: "settings"; settings: Settings }
  | { type: "start" }
  /** `turn` is the clue count the sender saw, so a double tap can't count twice. */
  | { type: "clue"; turn: number; text: string | null }
  | { type: "skip"; turn: number }
  | { type: "vote"; suspectId: string }
  | { type: "close-vote" }
  | { type: "next" }
  | { type: "again" }
  | { type: "chat"; text: string }
  | { type: "remove"; playerId: string }
  | { type: "leave" };

export function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  const cleaned = value
    .replace(/\s+/gu, " ")
    // Keep the zero-width joiner, which emoji and some scripts rely on.
    .replace(/[\p{Cc}\p{Cf}]/gu, (character) =>
      character === "\u200d" ? character : "",
    )
    .trim();
  return Array.from(cleaned).slice(0, maxLength).join("").trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIntegerBetween(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    Number.isInteger(value) &&
    (value as number) >= min &&
    (value as number) <= max
  );
}

export function parseProfile(value: unknown): Profile | null {
  if (!isRecord(value)) return null;
  const name = cleanText(value.name, LIMITS.nameLength);
  if (!name || !isColorId(value.color) || !isEmoji(value.emoji)) return null;
  return { name, color: value.color, emoji: value.emoji };
}

export function parseSettings(value: unknown): Settings | null {
  if (!isRecord(value)) return null;
  const { mode, rounds, cluesPerPlayer } = value;
  if (mode !== "irl" && mode !== "virtual") return null;
  if (!isIntegerBetween(rounds, LIMITS.minRounds, LIMITS.maxRounds))
    return null;
  if (
    !isIntegerBetween(
      cluesPerPlayer,
      LIMITS.minCluesPerPlayer,
      LIMITS.maxCluesPerPlayer,
    )
  ) {
    return null;
  }
  return { mode, rounds, cluesPerPlayer };
}

const SEAT_PATTERN = /^[A-Za-z0-9-]{20,64}$/;
const ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

export function parseClientMessage(raw: string): ClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;

  switch (data.type) {
    case "hello":
      return typeof data.seat === "string" && SEAT_PATTERN.test(data.seat)
        ? { type: "hello", seat: data.seat }
        : null;
    case "join": {
      const profile = parseProfile(data.profile);
      return profile &&
        typeof data.seat === "string" &&
        SEAT_PATTERN.test(data.seat)
        ? { type: "join", seat: data.seat, profile }
        : null;
    }
    case "profile": {
      const profile = parseProfile(data.profile);
      return profile ? { type: "profile", profile } : null;
    }
    case "settings": {
      const settings = parseSettings(data.settings);
      return settings ? { type: "settings", settings } : null;
    }
    case "clue":
      if (!isIntegerBetween(data.turn, 0, 1000)) return null;
      return {
        type: "clue",
        turn: data.turn,
        text: cleanText(data.text, LIMITS.clueLength) || null,
      };
    case "skip":
      return isIntegerBetween(data.turn, 0, 1000)
        ? { type: "skip", turn: data.turn }
        : null;
    case "vote":
      return typeof data.suspectId === "string" &&
        ID_PATTERN.test(data.suspectId)
        ? { type: "vote", suspectId: data.suspectId }
        : null;
    case "remove":
      return typeof data.playerId === "string" && ID_PATTERN.test(data.playerId)
        ? { type: "remove", playerId: data.playerId }
        : null;
    case "chat": {
      const text = cleanText(data.text, LIMITS.chatLength);
      return text ? { type: "chat", text } : null;
    }
    case "start":
    case "close-vote":
    case "next":
    case "again":
    case "leave":
      return { type: data.type };
    default:
      return null;
  }
}
