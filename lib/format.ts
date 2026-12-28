const list = new Intl.ListFormat("en", { style: "long", type: "conjunction" });

export function formatList(items: string[]): string {
  return list.format(items);
}

export function plural(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}
