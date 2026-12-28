import { describe, expect, it } from "vitest";
import { EMOJIS } from "./appearance";
import { createCode, formatCode, isCode, normalizeCode } from "./code";
import { LIMITS } from "./limits";
import { cleanText, parseClientMessage } from "./protocol";
import { WORDS } from "./words";

const parse = (value: unknown) => parseClientMessage(JSON.stringify(value));
const seat = "0b6f8a52-5d0e-4c43-9d8f-3f1b9e0c7a11";
const profile = { name: "Robin", color: "sky", emoji: "🦊" };

describe("parseClientMessage", () => {
  it("rejects junk", () => {
    expect(parseClientMessage("not json")).toBeNull();
    for (const junk of [null, 1, [], {}, { type: "nope" }, { type: "hello", seat: "short" }]) {
      expect(parse(junk)).toBeNull();
    }
  });

  it("rejects out-of-range settings", () => {
    const settings = { mode: "irl", rounds: 3, cluesPerPlayer: 2 };
    expect(parse({ type: "settings", settings })).toEqual({ type: "settings", settings });
    for (const bad of [{ rounds: 6 }, { rounds: 1.5 }, { cluesPerPlayer: 1 }, { mode: "x" }]) {
      expect(parse({ type: "settings", settings: { ...settings, ...bad } })).toBeNull();
    }
  });

  it("only accepts known colors and emoji", () => {
    expect(parse({ type: "join", seat, profile })).toEqual({ type: "join", seat, profile });
    expect(parse({ type: "join", seat, profile: { ...profile, emoji: "hello" } })).toBeNull();
    expect(parse({ type: "join", seat, profile: { ...profile, color: "toString" } })).toBeNull();
    expect(parse({ type: "join", seat, profile: { ...profile, name: "  " } })).toBeNull();
  });

  it("drops unknown fields", () => {
    expect(parse({ type: "start", playerId: "someone-else" })).toEqual({ type: "start" });
  });
});

describe("cleanText", () => {
  it("tidies whitespace, strips invisible characters and truncates by character", () => {
    expect(cleanText("  a \n\t b\u202e\u200b  ", 10)).toBe("a b");
    expect(cleanText("🦊🦊🦊", 2)).toBe("🦊🦊");
    expect(cleanText(42, 10)).toBe("");
  });
});

describe("codes", () => {
  it("round-trips however people paste them", () => {
    const code = createCode((max) => Math.floor(Math.random() * max));
    expect(isCode(code)).toBe(true);
    expect(normalizeCode(formatCode(code).toLowerCase())).toBe(code);
    expect(normalizeCode(` https://example.com/play/${code}?x=1 `)).toBe(code);
  });
});

describe("content", () => {
  it("has no duplicate words or emoji, and no overlong words", () => {
    expect(new Set(WORDS.map((word) => word.toLowerCase())).size).toBe(WORDS.length);
    expect(new Set(EMOJIS).size).toBe(EMOJIS.length);
    expect(WORDS.every((word) => word.length <= LIMITS.clueLength)).toBe(true);
  });
});
