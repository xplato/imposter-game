import { COLOR_IDS, EMOJIS } from "@/game/appearance";
import { parseProfile, type Profile } from "@/game/protocol";

const PROFILE_KEY = "imposter:profile";
const SEAT_PREFIX = "imposter:seat:";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Playing still works, it just won't be remembered.
  }
}

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

export function randomAppearance(
  taken: readonly Pick<Profile, "color" | "emoji">[] = [],
): Pick<Profile, "color" | "emoji"> {
  const colors = COLOR_IDS.filter((id) => !taken.some(({ color }) => color === id));
  const emojis = EMOJIS.filter((each) => !taken.some(({ emoji }) => emoji === each));
  return {
    color: pick(colors.length > 0 ? colors : COLOR_IDS),
    emoji: pick(emojis.length > 0 ? emojis : EMOJIS),
  };
}

export function loadProfile(): Profile | null {
  try {
    return parseProfile(JSON.parse(read(PROFILE_KEY) ?? "null"));
  } catch {
    return null;
  }
}

export function saveProfile(profile: Profile): void {
  write(PROFILE_KEY, JSON.stringify(profile));
}

const seats = new Map<string, string>();

export function seatFor(code: string): string {
  const key = SEAT_PREFIX + playerSlot() + code;
  const seat = seats.get(key) ?? read(key) ?? crypto.randomUUID();
  seats.set(key, seat);
  write(key, seat);
  return seat;
}

export function forgetSeat(code: string): void {
  const key = SEAT_PREFIX + playerSlot() + code;
  seats.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was stored.
  }
}

function playerSlot(): string {
  if (process.env.NODE_ENV !== "development") return "";
  const slot = new URLSearchParams(location.search).get("player");
  return slot ? `${slot}:` : "";
}
