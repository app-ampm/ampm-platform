import {
  formatDay,
  indiaDay,
  isLostItemOpen,
  shortDayOfWeek,
  type DayFunction,
  type LostItem,
  type LostItemOwner,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";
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

/** Over the page. */
export function openTitle(open: number): string {
  if (open === 0) return "Everything is settled";
  return open === 1 ? "1 thing to give back" : `${open} things to give back`;
}

/**
 * Where those stand, under it.
 *
 * @example
 * openLine(open); // "Nobody knows whose 2 of them are. 1 is kept for somebody."
 */
export function openLine(open: readonly Pick<LostItem, "status">[]): string | undefined {
  const known = open.filter(({ status }) => status === "claimed").length;
  const unknown = open.length - known;
  if (open.length === 1) return known ? "It is kept for somebody." : "Nobody knows whose it is.";
  const said = [
    unknown > 0 && `Nobody knows whose ${unknown} of them ${unknown === 1 ? "is" : "are"}`,
    known > 0 && `${known} ${known === 1 ? "is" : "are"} kept for somebody`,
  ].filter(Boolean);
  return said.length === 0 ? undefined : `${said.join(". ")}.`;
}

/** Whose it is, or who took it: "Meera Kapoor, Kapoor family". */
export const ownerWords = ({ name, household }: LostItemOwner): string =>
  [name, household].filter(Boolean).join(", ");

const functionName = (
  { functionId }: Pick<LostItem, "functionId">,
  functions: readonly DayFunction[],
): string | undefined => functions.find(({ id }) => id === functionId)?.name;

/** Where and when it was found: "By the stage, Sangeet, Sat 13 Feb". */
export const foundWords = (
  item: Pick<LostItem, "place" | "functionId" | "foundOn">,
  functions: readonly DayFunction[],
): string =>
  [item.place, functionName(item, functions), shortDayOfWeek(item.foundOn)]
    .filter(Boolean)
    .join(", ");

export interface LostLook {
  readonly label: string;
  readonly tone: StatusTone;
}

/** Where one that waits stands, for its chip. */
export const lookOf = ({ owner }: Pick<LostItem, "owner">): LostLook =>
  owner
    ? { label: `Kept for ${owner.name}`, tone: "info" }
    : { label: "Nobody knows whose", tone: "warning" };

/** What became of one: "Given back to Meera Kapoor, Kapoor family"; "Left with the hotel's desk". */
export function settledWords({ owner, outcome }: Pick<LostItem, "owner" | "outcome">): string {
  if (outcome !== null) return outcome;
  return owner ? `Given back to ${ownerWords(owner)}` : "Given back";
}

/** On which day it was settled; null while it isn't. */
export const settledOn = ({ settledAt }: Pick<LostItem, "settledAt">): string | null =>
  settledAt === null ? null : formatDay(indiaDay(new Date(settledAt)));

/** One, as a screen reader says it. */
export const itemSummary = (item: LostItem, functions: readonly DayFunction[]): string =>
  [
    item.what,
    foundWords(item, functions),
    isLostItemOpen(item) ? lookOf(item).label : settledWords(item),
  ].join(". ");
