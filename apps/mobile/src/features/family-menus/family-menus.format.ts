import {
  dayOfWeek,
  listInWords,
  type ClientMenuDetail,
  type ClientMenuItem,
  type ClientMenuVersion,
  type ComparedDish,
} from "@ampm/core";

import type { ComparedVersion } from "@/features/menus/compared-version";
import { dishesWords, functionWords } from "@/features/menus/menu-look";
import {
  cardChip,
  cardLine,
  given,
  standingsLine,
} from "@/features/shown-versions/shown-version.format";
import type { Chip } from "@/features/shown-versions/version.format";

/* What a family reads about what is served at its wedding (CP-34, App-Menu, Portal-Menu, D-380). No fetching. */

/** What a menu that is not there means, or one of another wedding: the server never says which. */
export const MENU_NOT_HERE = {
  title: "This menu isn’t here",
  description: "We may have taken it back, or the link is an old one.",
} as const;

const MENUS_LINE = "Read every dish. Nothing is ordered until you say yes.";

/** Under the title: "One to decide and one settled. Read every dish. Nothing is ordered until you say yes." */
export const menusLine = (
  menus: readonly Pick<ClientMenuItem, "standing">[],
  isOver = false,
): string => standingsLine(menus, MENUS_LINE, isOver);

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

/** When it is served, for a function that still goes ahead: "Sunday 14 February"; that it is off, for one that doesn't. */
const servedOn = ({ date, isOff }: ClientMenuDetail["function"]): string =>
  isOff ? "Called off" : dayOfWeek(date);

/** "Sangeet, Saturday 13 February", on its card. */
export const forWords = (fn: ClientMenuDetail["function"]): string => `${fn.name}, ${servedOn(fn)}`;

/**
 * Under a menu's name: its day, and the function it is for where the name doesn't say so already.
 *
 * @example
 * menuLine(menu); // "Sunday 14 February, for Reception"
 */
export function menuLine({ title, function: fn }: Pick<ClientMenuDetail, "title" | "function">) {
  const isSaid = title.toLowerCase().includes(fn.name.toLowerCase());
  return isSaid ? servedOn(fn) : `${servedOn(fn)}, for ${fn.name}`;
}

/** How many have said they come so far; null until AMPM shows the family who comes, and while nobody has. */
export const comingWords = (coming: number | null): string | null =>
  coming ? `${coming.toLocaleString("en-IN")} coming so far` : null;

/** The names of its dishes that `is` picks, in the order they are read. */
const dishesThat = ({ courses }: ComparedVersion, is: (dish: ComparedDish) => boolean): string[] =>
  courses.flatMap(({ dishes }) => dishes.filter(is)).map(({ dish }) => dish.name);

/** What a version changed: "Added", and the dishes that were. */
export interface MenuChange {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}

/**
 * What the version changed of the one they were shown before it (AMenu); empty where every dish is as it was.
 *
 * @example
 * menuChanges(compared); // [{ key: "added", label: "Added", value: "Pani puri" }, …]
 */
export function menuChanges(compared: ComparedVersion): readonly MenuChange[] {
  const rows = [
    { key: "added", label: "Added", names: dishesThat(compared, (it) => it.change === "new") },
    {
      key: "changed",
      label: "Changed",
      names: dishesThat(compared, (it) => it.change === "changed"),
    },
    { key: "gone", label: "Taken out", names: compared.gone.map(({ name }) => name) },
  ];
  return rows
    .filter(({ names }) => names.length > 0)
    .map(({ key, label, names }) => ({ key, label, value: listInWords(names) }));
}

/**
 * Which of its dishes have nuts; null while none does.
 *
 * @example
 * nutsLine(compared); // "Gulkand kulfi and badam halwa contain nuts."
 */
export function nutsLine(compared: ComparedVersion): string | null {
  const names = dishesThat(compared, ({ dish }) => dish.marks.includes("contains_nuts"));
  if (names.length === 0) return null;
  return `${listInWords(names)} ${names.length === 1 ? "contains" : "contain"} nuts.`;
}
