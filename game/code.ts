const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

export const CODE_LENGTH = 8;

const CODE_PATTERN = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);

export function createCode(randomInt: (max: number) => number): string {
  return Array.from(
    { length: CODE_LENGTH },
    () => ALPHABET[randomInt(ALPHABET.length)],
  ).join("");
}

export function normalizeCode(input: string): string {
  const fromLink = input.match(/\/play\/([^/?#\s]+)/i);
  return (fromLink ? fromLink[1] : input)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function isCode(value: string): boolean {
  return CODE_PATTERN.test(value);
}

export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
