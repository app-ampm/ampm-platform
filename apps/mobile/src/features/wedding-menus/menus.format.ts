import {
  clientAmount,
  dayOfWeek,
  formatAmount,
  formatNearDay,
  type DishMark,
  type MenuCourses,
  type MenuDetail,
  type MenuDish,
  type MenuListItem,
  type MenuVersion,
} from "@ampm/core";

import { goneLine, type ComparedVersion } from "@/features/menus/compared-version";
import {
  dishCount,
  dishesWords,
  foodName,
  functionWords,
  markName,
  type ServedAt,
} from "@/features/menus/menu-look";
import type { ShareBlocker } from "@/features/shown-versions/share-blocker";
import {
  PUT_AWAY,
  TEAM_ONLY,
  versionChip,
  versionName,
  type Chip,
  type TeamVersion,
} from "@/features/shown-versions/version.format";
import type { RecordNoun } from "@/features/shown-versions/version-moves";
import { versionStands } from "@/features/wedding-designs/designs.format";

/* What the team reads about a wedding's menus (TW-35, D-379). No fetching. */

/** What the sheets that ask before a move call it. */
export const MENU_NOUN: RecordNoun = { name: "menu", parts: "its dishes" };

/** Where a menu stands, as the mark on its panel reads: what its current version says, unless it is put away. */
export function menuChip(
  { status, current }: Pick<MenuListItem, "status" | "current">,
  now: Date,
): Chip {
  if (status === "closed") return PUT_AWAY;
  return current ? versionChip(current, now) : TEAM_ONLY;
}

/** "Sangeet, Saturday 13 February"; one that is off says so instead of its day. */
export const servedWords = (fn: ServedAt): string =>
  fn.isOff ? functionWords(fn) : `${fn.name}, ${dayOfWeek(fn.date)}`;

const given = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/** "Shared 6 November by Ritu" */
const sharedBy = ({ at, by }: NonNullable<TeamVersion["shared"]>, now: Date): string =>
  `Shared ${formatNearDay(at, now)} by ${given(by.name)}`;

/**
 * Where a version stands with the family, in the panel beside its dishes.
 *
 * @example
 * familyWords(version, now); // "Shared 6 November by Ritu. They have until 13 November."
 */
export function familyWords(version: TeamVersion, now: Date): string {
  const { status, shared, answerBy } = version;
  if (status !== "shared" || !shared) return `${versionStands(version, now)}.`;
  const until = answerBy
    ? ` They have until ${formatNearDay(answerBy, now, { day: "written" })}.`
    : "";
  return `${sharedBy(shared, now)}.${until}`;
}

/**
 * The line of words on a menu's panel: who shared which version and when, or what the family said of it.
 *
 * @example
 * menuLine(menu, now); // "Shared 5 November by Ishaan, version 1."
 */
export function menuLine({ current }: Pick<MenuListItem, "current">, now: Date): string {
  if (!current) return "Nobody has written it yet.";
  const { status, summary, answer, shared, versionNumber } = current;
  if (status === "draft") return summary ?? `Version ${versionNumber} is being written.`;
  if (status === "shared" && shared) {
    return `${sharedBy(shared, now)}, version ${versionNumber}.`;
  }
  return answer?.comment ? `“${answer.comment}”` : `${versionStands(current, now)}.`;
}

/** "14 dishes, 251 coming": what is on it, and for how many as they answered so far; null while neither is known. */
export function sizeWords({
  current,
  numbers,
}: Pick<MenuListItem, "current" | "numbers">): string | null {
  const words = [
    current ? dishesWords(current.dishCount) : null,
    numbers && numbers.invited > 0 ? `${numbers.coming} coming` : null,
  ].filter(Boolean);
  return words.length > 0 ? words.join(", ") : null;
}

/** A panel as a screen reader says it, once. */
export const menuSpoken = (menu: MenuListItem, now: Date): string =>
  [
    menu.title,
    servedWords(menu.function),
    versionName(menu),
    menuChip(menu, now).label,
    sizeWords(menu),
    menuLine(menu, now),
  ]
    .filter(Boolean)
    .join(", ");

/** How many, and how many wait for the family: "3 menus, 1 with the family". */
export function menusStanding(menus: readonly Pick<MenuListItem, "status">[]): string {
  const count = (status: MenuListItem["status"]): number =>
    menus.filter((each) => each.status === status).length;
  const inUse = menus.length - count("closed");
  const parts = [
    `${inUse} ${inUse === 1 ? "menu" : "menus"}`,
    count("review") > 0 ? `${count("review")} with the family` : null,
    count("approved") > 0 ? `${count("approved")} they said yes to` : null,
  ];
  return parts.filter(Boolean).join(", ");
}

/**
 * What a version changes about the one before it; null for a first one.
 *
 * @example
 * changesLine(compared); // "3 changes since version 1. No longer on it: Cut fruit."
 */
export function changesLine(compared: ComparedVersion): string | null {
  const { since, count } = compared;
  if (since === null) return null;
  const words = [
    count > 0 ? `${count} ${count === 1 ? "change" : "changes"} since version ${since}.` : null,
    goneLine(compared),
  ].filter(Boolean);
  return words.length > 0 ? words.join(" ") : `The same dishes as version ${since}.`;
}

/** In a sentence, but for the one that is a name. */
const markInWords = (mark: DishMark): string =>
  mark === "jain" ? markName(mark) : markName(mark).toLowerCase();

/** Whom a dish suits, and what they are told of it: "Veg, Jain, contains nuts". */
export const suitsWords = ({ food, marks }: Pick<MenuDish, "food" | "marks">): string =>
  [foodName(food), ...marks.map(markInWords)].join(", ");

/** What is in a dish and where it is cooked: "Six waters. Live counter"; null when neither is said. */
export const madeWords = ({
  description,
  isLiveCounter,
}: Pick<MenuDish, "description" | "isLiveCounter">): string | null =>
  [description, isLiveCounter ? "Live counter" : null].filter(Boolean).join(". ") || null;

/** What keeps a menu's draft from the family, as the server decides it; null when nothing does. */
export function shareBlocker(
  { function: { name, isOff } }: Pick<MenuDetail, "function">,
  { courses }: Pick<MenuVersion, "courses">,
): ShareBlocker | null {
  if (isOff) {
    return { title: `${name} no longer goes ahead`, text: "Choose another function for it first." };
  }
  if (courses.length > 0) return null;
  return { title: "Add the dishes first", text: "The family says yes to every dish on it." };
}

/** What the family sees and is asked, and what stays with the team. */
export const asksFor = ({ courses }: Pick<MenuVersion, "courses">): string => {
  const count = dishCount(courses);
  const dishes = count === 1 ? "the one dish" : `all ${count} dishes`;
  return `They see ${dishes}, and say yes to the menu as a whole, ask for changes or say no. What a plate costs stays with the team.`;
};

/** What one plate costs, and for all who come: null while either is not known. */
export function plateSum({ price, numbers }: Pick<MenuDetail, "price" | "numbers">): string | null {
  if (!price?.plate || !numbers || numbers.coming === 0) return null;
  return formatAmount(clientAmount(price.plate.minor * numbers.coming));
}

export const plateWords = (price: MenuDetail["price"]): string | null =>
  price?.plate ? formatAmount(clientAmount(price.plate.minor)) : null;

/** The kinds of food a guest asks for that a dish has to be marked for. */
const NEED_A_MARK = ["jain", "vegan"] as const satisfies readonly DishMark[];

/**
 * Those who come and would find nothing marked for them: the check AMPM does by hand before a menu goes to a kitchen.
 *
 * @example
 * leftOut(numbers, courses); // ["11 guests eat Jain food, and no dish is marked Jain."]
 */
export function leftOut(numbers: MenuDetail["numbers"], courses: MenuCourses): readonly string[] {
  const dishes = courses.flatMap((course) => course.dishes);
  if (!numbers || dishes.length === 0) return [];
  return NEED_A_MARK.flatMap((mark) => {
    const guests = numbers.diets.find(({ diet }) => diet === mark)?.guests ?? 0;
    if (guests === 0 || dishes.some(({ marks }) => marks.includes(mark))) return [];
    const who = guests === 1 ? "1 guest eats" : `${guests} guests eat`;
    return [`${who} ${markName(mark)} food, and no dish is marked ${markName(mark)}.`];
  });
}
