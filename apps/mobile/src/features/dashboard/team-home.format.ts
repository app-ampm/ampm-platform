import type { Href } from "expo-router";

import {
  addDays,
  capitalised,
  countWord,
  dayOfWeek,
  daysBetween,
  indiaClock,
  indiaDay,
  type CalendarEntry,
  type PaymentsViews,
  type StaffDashboard,
  type TaskCounts,
} from "@ampm/core";

import { waitedFor, type InboxItem, type InboxKind } from "@/features/inbox/inbox.format";
import { dueNow } from "@/features/tasks/tasks.format";
import { priceText } from "@/features/wedding-budget/budget.format";

import { dashboardCards } from "./dashboard.format";

/*
 * What the team's home holds for one person, in the new look (docs/planning/team-dashboard-plan.md §2, step 8): who
 * comes first, the figures of the lists they look after, and the days ahead. Pure: the clock is passed in.
 */

/** What was read for the person; what is not theirs to see is null, undefined or absent, never a zero. */
export interface HomeFacts {
  /** The lists of the inbox they have, and that were read. */
  readonly kinds: readonly InboxKind[];
  /** All that waits in those, the longest first. */
  readonly items: readonly InboxItem[];
  /** The lists of which more waits than was read. */
  readonly more: readonly InboxKind[];
  readonly day: StaffDashboard;
  /** The tasks that are the reader's to do, and all they may see. */
  readonly mine: TaskCounts | undefined;
  readonly everyones: TaskCounts | undefined;
  /** What families owe. */
  readonly families: PaymentsViews | undefined;
  readonly now: Date;
}

/** The day's counts of the lists whose page the person has: a figure opens its list, so there is none without it. */
export function theirDay(day: StaffDashboard, pages: ReadonlySet<string>): StaffDashboard {
  return {
    leads: pages.has("/leads") ? day.leads : null,
    enquiries: pages.has("/enquiries") ? day.enquiries : null,
    hotels: pages.has("/hotels-admin") ? day.hotels : null,
    subscriptions: pages.has("/finance") ? day.subscriptions : null,
  };
}

export type FirstThingKey = "waiting" | "money" | "hotels" | "leads" | "subscriptions";

/** One thing that wants doing now, and the page it is done on. */
export interface FirstThing {
  readonly key: FirstThingKey;
  /** Why now: how long somebody has waited, or which list it is from. */
  readonly over: string;
  readonly title: string;
  readonly detail: string;
  readonly action: string;
  readonly href: Href;
}

/** How many things come first; with more, none of them would. */
const FIRST_THINGS = 3;

const isFree = ({ holder }: InboxItem): boolean => holder === null || holder === "You";

/**
 * Whom the reader answers next: a chat that is late, then the longest wait that no colleague has taken, then theirs.
 * Nobody where they may only read what waits.
 */
export function nextToAnswer(items: readonly InboxItem[]): InboxItem | undefined {
  const theirs = items.filter(({ canAnswer }) => canAnswer);
  return theirs.find(({ isLate }) => isLate) ?? theirs.find(isFree) ?? theirs[0];
}

function waitingFirst(item: InboxItem, now: Date): FirstThing {
  const waited = `${item.isLate ? "Late, waiting" : "Waiting"} ${waitedFor(item, now)}`;
  return {
    key: "waiting",
    over: isFree(item) ? waited : `${waited}, with ${item.holder}`,
    title: `Answer ${item.who}`,
    detail: item.line,
    action: "Answer",
    href: item.href,
  };
}

function lateMoney({ late }: PaymentsViews): FirstThing {
  const isOne = late.count === 1;
  return {
    key: "money",
    over: "Money",
    title: `${priceText(late.owed)} is late`,
    detail: `${capitalised(countWord(late.count))} ${isOne ? "payment" : "payments"} from families`,
    action: isOne ? "See it" : "See them",
    href: "/finance/weddings",
  };
}

const OVER = { hotels: "Hotels", leads: "Leads", subscriptions: "Plans" } as const;

/** The lists that hold something to do, in the words of today's cards; "Read it" where they say "Read them" of one. */
function listsFirst(day: StaffDashboard): FirstThing[] {
  const counts = {
    hotels: day.hotels?.staleRates ?? 0,
    leads: day.leads?.new ?? 0,
    subscriptions: day.subscriptions?.expiring ?? 0,
  };
  const areas = { leads: true, enquiries: false, finance: true, hotels: true };
  return dashboardCards(day, { chats: null, requests: 0 }, areas).flatMap(
    ({ key, title, detail, action, href }) => {
      if (key !== "hotels" && key !== "leads" && key !== "subscriptions") return [];
      if (counts[key] === 0) return [];
      const asked = counts[key] === 1 ? action.replace("them", "it") : action;
      return [{ key, over: OVER[key], title, detail, action: asked, href }];
    },
  );
}

/**
 * What comes first today, three things at most: whoever has waited for an answer, then money that is late, then the
 * lists that hold something. Only what there is.
 */
export function firstThings({ items, families, day, now }: HomeFacts): readonly FirstThing[] {
  const next = nextToAnswer(items);
  return [
    ...(next ? [waitingFirst(next, now)] : []),
    ...(families && families.late.count > 0 ? [lateMoney(families)] : []),
    ...listsFirst(day),
  ].slice(0, FIRST_THINGS);
}

export type HomeFigureKey =
  "tasks" | "chat" | "enquiry" | "request" | "leads" | "hotels" | "subscriptions";

/** How much one of the person's lists holds, and the list it opens. */
export interface HomeFigure {
  readonly key: HomeFigureKey;
  readonly count: string;
  readonly label: string;
  readonly note: string;
  readonly isLate?: boolean;
  readonly href: Href;
}

/** "Longest, 41 min" of the ones of a kind, or that nobody waits. */
function longestOf(kind: InboxKind, { items, now }: HomeFacts): string {
  const longest = items.find((item) => item.kind === kind);
  return longest ? `Longest, ${waitedFor(longest, now)}` : "Nobody waits";
}

function countOf(kind: InboxKind, { items, more }: HomeFacts): string {
  return `${items.filter((item) => item.kind === kind).length}${more.includes(kind) ? "+" : ""}`;
}

function chatFigure(facts: HomeFacts): HomeFigure | null {
  if (!facts.kinds.includes("chat")) return null;
  const late = facts.items.filter(({ isLate }) => isLate).length;
  return {
    key: "chat",
    count: countOf("chat", facts),
    label: "Chats",
    note:
      late > 0
        ? `${capitalised(countWord(late))} ${late === 1 ? "is" : "are"} late`
        : longestOf("chat", facts),
    isLate: late > 0,
    href: "/chat",
  };
}

/** The server's own count, which the menu shows too. */
function enquiryFigure(facts: HomeFacts): HomeFigure | null {
  const { enquiries } = facts.day;
  if (!enquiries) return null;
  const { waiting, hotelReplied } = enquiries;
  const replied = `${capitalised(countWord(hotelReplied))} ${hotelReplied === 1 ? "hotel" : "hotels"} replied`;
  return {
    key: "enquiry",
    count: String(waiting),
    label: "Hotel requests",
    note: hotelReplied > 0 ? replied : longestOf("enquiry", facts),
    href: "/enquiries?stage=waiting",
  };
}

function requestFigure(facts: HomeFacts): HomeFigure | null {
  if (!facts.kinds.includes("request")) return null;
  return {
    key: "request",
    count: countOf("request", facts),
    label: "Requests",
    note: longestOf("request", facts),
    href: "/weddings/requests",
  };
}

function leadsFigure({ day: { leads } }: HomeFacts): HomeFigure | null {
  if (!leads) return null;
  const thisWeek = capitalised(countWord(leads.newThisWeek));
  return {
    key: "leads",
    count: String(leads.new),
    label: "New leads",
    note: leads.newThisWeek === 0 ? "None this week" : `${thisWeek} this week`,
    href: "/leads",
  };
}

function ratesFigure({ day: { hotels } }: HomeFacts): HomeFigure | null {
  if (!hotels) return null;
  const { staleRates, maxAgeDays } = hotels;
  return {
    key: "hotels",
    count: String(staleRates),
    label: "Old rates",
    note: staleRates > 0 ? `Over ${maxAgeDays} days old` : "All are fresh",
    href: staleRates > 0 ? "/hotels-admin?freshness=stale" : "/hotels-admin",
  };
}

function plansFigure({ day: { subscriptions } }: HomeFacts): HomeFigure | null {
  if (!subscriptions) return null;
  const { expiring, noticeDays } = subscriptions;
  return {
    key: "subscriptions",
    count: String(expiring),
    label: "Plans ending",
    note: `Within ${countWord(noticeDays)} ${noticeDays === 1 ? "day" : "days"}`,
    href: "/finance?tab=expiring",
  };
}

/** Everyone's that is late or due today, and how many of them are the reader's. */
function tasksFigure({ mine, everyones }: HomeFacts): HomeFigure | null {
  if (!mine || !everyones) return null;
  const due = dueNow(everyones);
  const theirs = dueNow(mine);
  const yours = `${capitalised(theirs === 0 ? "none" : countWord(theirs))} ${theirs < 2 ? "is" : "are"} yours`;
  return {
    key: "tasks",
    count: String(due),
    label: "Tasks due",
    note: due === 0 ? "Nothing is due" : yours,
    href: "/tasks",
  };
}

/** How the lists the person looks after stand; whoever works on their own weddings has the tasks first. */
export function homeFigures(facts: HomeFacts, isOnWeddings: boolean): readonly HomeFigure[] {
  const tasks = tasksFigure(facts);
  const lists = [chatFigure, enquiryFigure, requestFigure, leadsFigure, ratesFigure, plansFigure];
  const theirs = lists.map((figure) => figure(facts));
  return (isOnWeddings ? [tasks, ...theirs] : [...theirs, tasks]).filter(
    (figure) => figure !== null,
  );
}

/** The figures in rows of `most` or fewer, as even as they come: seven are 3, 2 and 2 rather than 3, 3 and 1. */
export function evenRows<Item>(items: readonly Item[], most: number): readonly (readonly Item[])[] {
  const count = Math.ceil(items.length / most);
  const rows: (readonly Item[])[] = [];
  let start = 0;
  for (let row = 0; row < count; row += 1) {
    const size = Math.ceil((items.length - start) / (count - row));
    rows.push(items.slice(start, start + size));
    start += size;
  }
  return rows;
}

const DAYS_AHEAD = 14;

/** Today and the thirteen days after it, in India. */
export function daysAhead(now: Date): { readonly from: string; readonly to: string } {
  const from = indiaDay(now);
  return { from, to: addDays(from, DAYS_AHEAD - 1) };
}

/** What is on in those days: functions, visits, payments and answers. Tasks have a place of their own on the page. */
export const isAhead = ({ kind }: Pick<CalendarEntry, "kind">): boolean => kind !== "task";

export interface NextFunctionWords {
  /** How far off it is: "Next function, in four days". */
  readonly over: string;
  readonly title: string;
  /** "Saturday 2 January, 16:00". */
  readonly detail: string;
  readonly entry: CalendarEntry;
}

function howFar(day: string, now: Date): string {
  const days = daysBetween(indiaDay(now), day);
  if (days === 0) return "Next function, today";
  return days === 1 ? "Next function, tomorrow" : `Next function, in ${countWord(days)} days`;
}

/** The first function from today on that has not begun; none when the days read hold none. */
export function nextFunction(
  entries: readonly CalendarEntry[],
  now: Date,
): NextFunctionWords | undefined {
  const today = indiaDay(now);
  const clock = indiaClock(now.toISOString());
  const entry = entries.find(
    ({ kind, day, time }) =>
      kind === "function" && (day > today || (day === today && (time ?? "24:00") > clock)),
  );
  if (entry?.kind !== "function") return undefined;
  const { day, time, title, wedding } = entry;
  return {
    over: howFar(day, now),
    title: `${wedding.name}, ${title}`,
    detail: [dayOfWeek(day), time].filter(Boolean).join(", "),
    entry,
  };
}

/** Whether anything is late, or due in the next 30 days. */
export const isOwed = (views: PaymentsViews | undefined): boolean =>
  views !== undefined && views.late.count + views.soon.count > 0;
