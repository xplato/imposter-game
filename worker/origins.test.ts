import { expect, it } from "vitest";
import { isAllowedOrigin } from "./origins";

it("matches exact origins and single-label wildcards only", () => {
  const allowed = "http://localhost:3000, https://game.example, https://imposter-*.vercel.app/";
  expect(isAllowedOrigin("http://localhost:3000", allowed)).toBe(true);
  expect(isAllowedOrigin("https://game.example", allowed)).toBe(true);
  expect(isAllowedOrigin("https://imposter-git-main.vercel.app", allowed)).toBe(true);

  expect(isAllowedOrigin(null, allowed)).toBe(false);
  expect(isAllowedOrigin("https://gamexexample", allowed)).toBe(false);
  expect(isAllowedOrigin("https://game.example.evil.test", allowed)).toBe(false);
  expect(isAllowedOrigin("https://imposter-a.evil.test/.vercel.app", allowed)).toBe(false);
  expect(isAllowedOrigin("https://anything", "")).toBe(false);
});
