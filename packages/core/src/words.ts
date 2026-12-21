const WORDS = [
  "no",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
] as const;

/**
 * A small count as a word, for a sentence: "four venues", "no hotels"; the figure itself past ten.
 *
 *   `${countWord(venues.length)} venues` // "four venues"
 */
export function countWord(count: number): string {
  return WORDS[count] ?? String(count);
}

/** The first letter as a capital: "four venues" to "Four venues". */
export function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Names in a sentence: "a", "a and b", "a, b and c".
 *
 *   `Asking ${listInWords(names)}` // "Asking Lake Palace, Bagh Mahal and Umaid Garh"
 */
export function listInWords(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1) ?? ""}`;
}
