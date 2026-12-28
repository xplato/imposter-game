export function isAllowedOrigin(origin: string | null, allowed: string): boolean {
  if (!origin) return false;
  return allowed
    .split(",")
    .map((pattern) => pattern.trim().replace(/\/$/, ""))
    .filter(Boolean)
    .some((pattern) => {
      const source = pattern
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replaceAll("\\*", "[a-z0-9-]+");
      return new RegExp(`^${source}$`, "i").test(origin);
    });
}
