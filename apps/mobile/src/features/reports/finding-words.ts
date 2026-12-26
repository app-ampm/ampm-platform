import { countWord } from "@ampm/core";

/* How a report counts in words (D-342). */

export const isAre = (count: number): string => (count === 1 ? "is" : "are");

export const counted = (count: number, one: string, many: string): string =>
  `${countWord(count)} ${count === 1 ? one : many}`;

/** "two of five weddings", "both weddings", "the wedding". */
export function someOf(part: number, whole: number, one: string, many: string): string {
  if (whole === 1) return `the ${one}`;
  if (part === whole) return whole === 2 ? `both ${many}` : `all ${countWord(whole)} ${many}`;
  return `${countWord(part)} of ${countWord(whole)} ${many}`;
}

/** What there is to say, one sentence after the other; null for nothing. */
export const sentences = (...said: readonly (string | null)[]): string | null =>
  said.filter((each) => each !== null).join(" ") || null;
