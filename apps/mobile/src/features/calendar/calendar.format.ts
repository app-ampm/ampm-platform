import type { Href } from "expo-router";

import {
  capitalised,
  countWord,
  dayInFull,
  dayOfWeek,
  type CalendarEntry,
  type CalendarKind,
} from "@ampm/core";
import type { IconName } from "@ampm/ui";

import { taskHref } from "@/features/tasks/tasks.format";
import {
  weddingApprovalsHref,
  weddingFunctionHref,
  weddingHref,
  weddingMilestoneHref,
  weddingRosterHref,
} from "@/features/weddings/weddings.format";

import { isWithin, type CalendarPeriod } from "./calendar-period";

/*
 * The words of the team's calendar (TW-02, D-341): what each thing on it is, whose, and what opens it. Days and times
 * are India's. No fetching.
 */

export const CALENDAR_HREF = "/home/calendar" as const;

/** Which of it is shown (Admin-Calendar's chips). */
export type CalendarShow = "everything" | "weddings" | "visits" | "due" | "mine";

export const CALENDAR_SHOWS: readonly { readonly show: CalendarShow; readonly label: string }[] = [
  { show: "everything", label: "Everything" },
  { show: "weddings", label: "Weddings" },
  { show: "visits", label: "Hotel visits" },
  { show: "due", label: "Due dates" },
  { show: "mine", label: "Only mine" },
];

const GROUP: Readonly<Record<CalendarKind, "weddings" | "visits" | "due">> = {
  function: "weddings",
  shift: "weddings",
  wedding: "weddings",
  visit: "visits",
  task: "due",
  payment: "due",
  answer: "due",
};

export const isDue = ({ kind }: Pick<CalendarEntry, "kind">): boolean => GROUP[kind] === "due";

export function isShown(entry: CalendarEntry, show: CalendarShow): boolean {
  if (show === "everything") return true;
  return show === "mine" ? entry.isMine : GROUP[entry.kind] === show;
}

/** The mark beside what is not a function, which has its own colour. */
export const ENTRY_ICONS: Readonly<Record<Exclude<CalendarKind, "function">, IconName>> = {
  wedding: "heart",
  shift: "users",
  visit: "map-pin",
  task: "clock",
  payment: "clock",
  answer: "clock",
};

/** Where it is looked after. */
export function entryHref(entry: CalendarEntry): Href {
  switch (entry.kind) {
    case "function":
      return weddingFunctionHref(entry.wedding.id, entry.id);
    case "wedding":
      return weddingHref(entry.id);
    case "shift":
      return weddingRosterHref(entry.wedding.id);
    case "visit":
      return { pathname: "/enquiries/[id]", params: { id: entry.enquiryId } };
    case "task":
      return taskHref(entry.id);
    case "payment":
      return weddingMilestoneHref(entry.wedding.id, entry.id);
    case "answer":
      return weddingApprovalsHref(entry.wedding.id);
  }
}

/**
 * Short, for a day of the month: "Sangeet, Rhea & Aarav", "Book the tasting, 11:00". What a title does not say of
 * itself comes first, since a narrow day cuts the end off.
 */
export function entryWords(entry: CalendarEntry): string {
  const { title, time } = entry;
  switch (entry.kind) {
    case "function":
      return `${title}, ${entry.wedding.name}`;
    case "wedding":
      return title;
    case "shift":
      return [`Your shift, ${title}`, time].filter(Boolean).join(", ");
    case "visit":
      return [`Visit, ${title}`, time].filter(Boolean).join(", ");
    case "task":
      return [title, time].filter(Boolean).join(", ");
    case "payment":
      return `Payment due, ${title}`;
    case "answer":
      return `Answer due, ${title}`;
  }
}

const unlessSure = (words: string, isConfirmed: boolean): string =>
  isConfirmed ? words : `${words}. Not confirmed yet`;

/** What it is, under its title in the list of a day. */
export function entryDetail(entry: CalendarEntry): string {
  switch (entry.kind) {
    case "function": {
      const until = entry.until ? `, until ${entry.until}` : "";
      return unlessSure(`${entry.wedding.name}${until}`, entry.isConfirmed);
    }
    case "wedding":
      return "A day of the wedding";
    case "shift":
      return `Your shift until ${entry.until}, ${entry.wedding.name}`;
    case "visit":
      return unlessSure(`Hotel visit with ${entry.client}`, entry.isConfirmed);
    case "task": {
      const whose = entry.isMine ? "Your task" : `${entry.owner}’s task`;
      return [whose, entry.wedding?.name].filter(Boolean).join(", ");
    }
    case "payment":
      return `The family’s payment is due, ${entry.wedding.name}`;
    case "answer":
      return `The family’s answer is due, ${entry.wedding.name}`;
  }
}

/** Something that was due by a day that has passed, and still is. */
export const isLate = (entry: CalendarEntry, today: string): boolean =>
  isDue(entry) && entry.day < today;

/** "19:30", "All day" for what fills one, "Due" for what is due by its end. */
export const whenWords = (entry: CalendarEntry): string =>
  entry.time ?? (isDue(entry) ? "Due" : "All day");

/** A row in one breath: "19:30, Sangeet. Rhea & Aarav, until 01:00". */
export const entrySpoken = (entry: CalendarEntry, today: string): string =>
  `${whenWords(entry)}, ${entry.title}. ${entryDetail(entry)}${isLate(entry, today) ? ". Late" : ""}`;

/** "Today, Friday 6 November", or the day alone. */
export const dayTitle = (day: string, today: string): string =>
  day === today ? `Today, ${dayOfWeek(day)}` : dayOfWeek(day);

/** A day as a screen reader hears it: "Friday 6 November 2026, today. Sangeet, Rhea & Aarav". */
export const daySpoken = (day: string, entries: readonly CalendarEntry[], today: string): string =>
  [
    day === today ? `${dayInFull(day)}, today` : dayInFull(day),
    ...(entries.length > 0 ? entries.map(entryWords) : ["Nothing on"]),
  ].join(". ");

const counted = (count: number, one: string, many: string): string[] =>
  count === 0 ? [] : [`${countWord(count)} ${count === 1 ? one : many}`];

/** "Two weddings this month, and one visit", as the board has it; another month is named over the words alone. */
export function periodSummary(
  entries: readonly CalendarEntry[],
  period: CalendarPeriod,
  today: string,
): string {
  const when = isWithin(today, period) ? ` this ${period.view}` : "";
  const weddings = new Set(
    entries.flatMap(({ kind, wedding }) => (GROUP[kind] === "weddings" ? [wedding?.id] : [])),
  );
  const [first, ...rest] = [
    ...counted(weddings.size, "wedding", "weddings"),
    ...counted(entries.filter(({ kind }) => kind === "visit").length, "visit", "visits"),
    ...counted(entries.filter(isDue).length, "thing due", "things due"),
  ];
  if (first === undefined) return `Nothing on${when}`;
  const others = rest.length > 1 ? `, ${rest.join(" and ")}` : rest.map((one) => `, and ${one}`)[0];
  return `${capitalised(first)}${when}${others ?? ""}`;
}
