import {
  capitalised,
  countWord,
  formatNearDay,
  formatShortDay,
  listInWords,
  type LateChecks,
  type LatePayments,
  type LateTasks,
  type LateWedding,
  type UnconfirmedWork,
  type WeddingLate,
} from "@ampm/core";
import type { Href } from "expo-router";

import { lateWords, taskHref, tasksHref } from "@/features/tasks/tasks.format";
import { priceText } from "@/features/wedding-budget/budget.format";
import { momentWords } from "@/features/wedding-readiness/readiness.format";
import {
  weddingMilestoneHref,
  weddingPaymentsHref,
  weddingReadinessHref,
  weddingVendorHref,
  weddingVendorsHref,
} from "@/features/weddings/weddings.format";

/*
 * What is late on a wedding, in words (TW-01, TW-32, AC-29.4, D-340): one line for the team's home, and a line for
 * each part on the wedding's own page, with the way to it. No fetching.
 */

export const LATE_TITLE = "What is late";

/** One part of what is late, as a row that opens it. */
export interface LateLine {
  readonly key: keyof WeddingLate;
  readonly title: string;
  readonly detail: string;
  readonly href: Href;
}

const counted = (count: number, one: string, many: string): string =>
  `${countWord(count)} ${count === 1 ? one : many}`;

/** "₹12,50,000 not paid"; how many there are while none of them has an amount yet. */
const unpaid = ({ count, owed }: LatePayments): string =>
  owed.minor > 0 ? `${priceText(owed)} not paid` : `${counted(count, "payment", "payments")} late`;

/**
 * All of it in a line, for the team's home: "Four late tasks, ₹12,50,000 not paid and two vendors not confirmed".
 *
 * @example
 * lateSummary(late.items[0]); // "One late task"
 */
export function lateSummary({ tasks, payments, vendors, checks }: WeddingLate): string {
  const parts = [
    tasks ? counted(tasks.count, "late task", "late tasks") : null,
    payments ? unpaid(payments) : null,
    vendors ? `${counted(vendors.length, "vendor", "vendors")} not confirmed` : null,
    checks ? counted(checks.count, "late check", "late checks") : null,
  ];
  return capitalised(listInWords(parts.filter((part) => part !== null)));
}

function tasksLine(projectId: string, { count, oldest }: LateTasks, now: Date): LateLine {
  const late = lateWords(oldest.dueDate, now) ?? "Late";
  if (count === 1) {
    return { key: "tasks", title: oldest.title, detail: late, href: taskHref(oldest.id) };
  }
  return {
    key: "tasks",
    title: capitalised(`${countWord(count)} tasks are late`),
    detail: `${oldest.title} has waited longest: ${late.toLowerCase()}`,
    href: tasksHref(projectId),
  };
}

function paymentsLine(projectId: string, late: LatePayments, now: Date): LateLine {
  const { count, owed, oldest } = late;
  const due = `was due ${formatNearDay(oldest.dueDate, now)}`;
  const said = oldest.saysPaid ? ". The family says it is paid" : "";
  if (count === 1) {
    const what = owed.minor > 0 ? priceText(owed) : oldest.name;
    const detail = owed.minor > 0 ? oldest.name : "It has no amount yet";
    const href = weddingMilestoneHref(projectId, oldest.id);
    return { key: "payments", title: `${what} ${due}`, detail: `${detail}${said}`, href };
  }
  const payments = `${countWord(count)} payments`;
  return {
    key: "payments",
    title:
      owed.minor > 0
        ? `${priceText(owed)} is late, over ${payments}`
        : capitalised(`${payments} are late`),
    detail: `${oldest.name} ${due}${said}`,
    href: weddingPaymentsHref(projectId),
  };
}

/** "photography (Mehendi)", or "photography" for the whole wedding. */
const workWords = ({ category, function: event }: UnconfirmedWork): string =>
  event ? `${category.toLowerCase()} (${event})` : category.toLowerCase();

/** From here on they are counted rather than named, so the row says all of it on a phone too. */
const NAMED = 2;

/** "Raga Sound hasn’t signed. Nobody is chosen for photography (Mehendi)", or how many there are of each. */
function vendorsWords(works: readonly UnconfirmedWork[]): string {
  const chosen = works.flatMap(({ vendor }) => (vendor ? [vendor.name] : []));
  const open = works.filter(({ vendor }) => vendor === null);
  const isNamed = works.length <= NAMED;
  const who = isNamed ? listInWords(chosen) : capitalised(countWord(chosen.length));
  const what = isNamed
    ? listInWords(open.map(workWords))
    : counted(open.length, "kind of work", "kinds of work");
  return [
    chosen.length > 0 ? `${who} ${chosen.length === 1 ? "hasn’t" : "haven’t"} signed` : null,
    open.length > 0 ? `Nobody is chosen for ${what}` : null,
  ]
    .filter((sentence) => sentence !== null)
    .join(". ");
}

function vendorsLine(projectId: string, works: readonly UnconfirmedWork[], now: Date): LateLine {
  const [first] = works;
  if (first && works.length === 1) {
    const { vendor } = first;
    const day = formatShortDay(first.day, now);
    return {
      key: "vendors",
      title: vendorsWords(works),
      detail: vendor ? `${capitalised(workWords(first))}, on ${day}` : `It is on ${day}`,
      href: vendor ? weddingVendorHref(projectId, vendor.optionId) : weddingVendorsHref(projectId),
    };
  }
  return {
    key: "vendors",
    title: capitalised(`${countWord(works.length)} vendors aren’t confirmed`),
    detail: vendorsWords(works),
    href: weddingVendorsHref(projectId),
  };
}

function checksLine(projectId: string, { count, oldest }: LateChecks, now: Date): LateLine {
  const due = `was due ${momentWords(oldest.dueAt, now)}`;
  return {
    key: "checks",
    title: count === 1 ? oldest.title : capitalised(`${countWord(count)} checks are late`),
    detail:
      count === 1
        ? `Before the ${oldest.function}, ${due}`
        : `${oldest.title} (${oldest.function}) ${due}`,
    href: weddingReadinessHref(projectId),
  };
}

/**
 * What is late on one wedding, a row for each part that has something: its tasks, its payments, its vendors, the checks
 * before its functions.
 */
export function lateLines(projectId: string, late: WeddingLate, now: Date): readonly LateLine[] {
  const { tasks, payments, vendors, checks } = late;
  return [
    tasks ? tasksLine(projectId, tasks, now) : null,
    payments ? paymentsLine(projectId, payments, now) : null,
    vendors ? vendorsLine(projectId, vendors, now) : null,
    checks ? checksLine(projectId, checks, now) : null,
  ].filter((line) => line !== null);
}

/** What the button under the first few weddings says: "Show all eight weddings". */
export const showAllWords = (weddings: readonly LateWedding[]): string =>
  `Show all ${countWord(weddings.length)} weddings`;
