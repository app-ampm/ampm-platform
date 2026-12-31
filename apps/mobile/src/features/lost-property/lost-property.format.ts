import {
  capitalised,
  countWord,
  formatNearDay,
  indiaDay,
  isLostItemOpen,
  type DayFunction,
  type LostItem,
  type LostItemOwner,
} from "@ampm/core";
import type { Href } from "expo-router";

/* What the page of what was found says (TW-45, D-425). Pure words, no fetching. */

export const lostPropertyHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/lost-and-found",
  params: { projectId },
});

/** What is still to be settled, and what is. */
export const inTwo = (items: readonly LostItem[]) => ({
  open: items.filter(isLostItemOpen),
  settled: items.filter((item) => !isLostItemOpen(item)),
});

/** Over the page: "Three things to give back". */
export function openTitle(open: number): string {
  if (open === 0) return "Everything is settled";
  return `${capitalised(countWord(open))} thing${open === 1 ? "" : "s"} to give back`;
}

/** Whose it is, or who took it: "Meera Kapoor, Kapoor family". */
export const ownerWords = ({ name, household }: LostItemOwner): string =>
  [name, household].filter(Boolean).join(", ");

const functionName = (
  { functionId }: Pick<LostItem, "functionId">,
  functions: readonly DayFunction[],
): string | undefined => functions.find(({ id }) => id === functionId)?.name;

/** Where it was found: "By the stage, Sangeet". */
export const placeWords = (
  item: Pick<LostItem, "place" | "functionId">,
  functions: readonly DayFunction[],
): string => [item.place, functionName(item, functions)].filter(Boolean).join(", ");

/** Where and when it was found: "By the stage, Sangeet, 13 February". */
export const foundWords = (
  item: Pick<LostItem, "place" | "functionId" | "foundOn">,
  functions: readonly DayFunction[],
): string => `${placeWords(item, functions)}, ${formatNearDay(item.foundOn, new Date())}`;

/** Where one that waits stands. */
export const whoseWords = ({ owner }: Pick<LostItem, "owner">): string =>
  owner ? `Kept for ${owner.name}` : "Nobody knows whose";

/** What became of one: "Given back to Meera Kapoor, Kapoor family"; "Left with the hotel's desk". */
export function settledWords({ owner, outcome }: Pick<LostItem, "owner" | "outcome">): string {
  if (outcome !== null) return outcome;
  return owner ? `Given back to ${ownerWords(owner)}` : "Given back";
}

/** On which day it was settled; null while it isn't. */
export const settledOn = ({ settledAt }: Pick<LostItem, "settledAt">): string | null =>
  settledAt === null ? null : formatNearDay(indiaDay(new Date(settledAt)), new Date());

/** One, as a screen reader says it. */
export const itemSummary = (item: LostItem, functions: readonly DayFunction[]): string =>
  [
    item.what,
    foundWords(item, functions),
    isLostItemOpen(item) ? whoseWords(item) : settledWords(item),
  ].join(". ");
