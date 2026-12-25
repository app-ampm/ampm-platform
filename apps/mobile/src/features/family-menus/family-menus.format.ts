import {
  capitalised,
  countWord,
  dayOfWeek,
  type ClientMenuDetail,
  type ClientMenuItem,
  type ClientMenuVersion,
} from "@ampm/core";

import { goneLine, type ComparedVersion } from "@/features/menus/compared-version";
import { dishesWords, functionWords } from "@/features/menus/menu-look";
import {
  cardChip,
  cardLine,
  given,
  standingsHeadline,
} from "@/features/shown-versions/shown-version.format";
import type { Chip } from "@/features/shown-versions/version.format";

/* What a family reads about what is served at its wedding (CP-34, App-Menu, Portal-Menu, D-380). No fetching. */

/** What a menu that is not there means, or one of another wedding: the server never says which. */
export const MENU_NOT_HERE = {
  title: "This menu isn’t here",
  description: "We may have taken it back, or the link is an old one.",
} as const;

export const MENUS_LINE = "Read every dish. Nothing is ordered until you say yes.";

/** What heads the page: "One to decide and one settled". */
export const menusHeadline = (menus: readonly Pick<ClientMenuItem, "standing">[]): string =>
  standingsHeadline(menus, "Your menus");

/** Where nothing is asked any more, for the function no longer goes ahead. */
export const FUNCTION_OFF: Chip = { label: "Called off", tone: "neutral", icon: "x-circle" };

/** The chip of its card in the list. */
export const menuChip = (menu: ClientMenuItem, now: Date): Chip =>
  menu.function.isOff ? FUNCTION_OFF : cardChip(menu, now);

/** A card as a screen reader says it, once. */
export const menuSpoken = (menu: ClientMenuItem, readerId: string, now: Date): string =>
  [
    menu.title,
    functionWords(menu.function),
    dishesWords(menu.current.dishCount),
    menuChip(menu, now).label,
    cardLine(menu, readerId, now),
  ].join(", ");

/** Which version it is, and who at AMPM sent it: "Version 2, from Ritu". */
export const fromWords = ({
  versionNumber,
  shared,
}: Pick<ClientMenuVersion, "versionNumber" | "shared">): string =>
  `Version ${versionNumber}, from ${given(shared.by.name)}`;

/** "Sunday 14 February"; that it is off, for a function that is. */
export const servedOn = ({ date, isOff }: ClientMenuDetail["function"]): string =>
  isOff ? "Called off" : dayOfWeek(date);

/** How many have said they come so far; null until AMPM shows the family who comes, and while nobody has. */
export const comingWords = (coming: number | null): string | null =>
  coming ? `${coming.toLocaleString("en-IN")} coming so far` : null;

/**
 * How many dishes the version marks (App-Menu); null for the first they were shown, and where dishes only went.
 *
 * @example
 * markedLine(compared); // "Three changes, marked in gold"
 */
export function markedLine({ since, count, gone }: ComparedVersion): string | null {
  if (since === null) return null;
  if (count === 0) return gone.length > 0 ? null : `The same dishes as version ${since}`;
  return `${capitalised(countWord(count))} ${count === 1 ? "change" : "changes"}, marked in gold`;
}

/** What the version changes, in the order it is read: how much is marked, then what is no longer there. */
export const changeLines = (compared: ComparedVersion): readonly string[] =>
  compared.since === null
    ? []
    : [markedLine(compared), goneLine(compared)].filter((line) => line !== null);
