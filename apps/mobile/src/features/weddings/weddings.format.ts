import {
  formatDayRange,
  formatShortDayRange,
  indiaDate,
  type WeddingProjectStaffView,
  type WeddingProjectStatus,
  type WeddingProjectSummary,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";
import type { Href } from "expo-router";

import { areDatesOpen } from "./dates-open";

/*
 * The words of the wedding screens (TW-30 to TW-32): where a wedding stands, how far off it is, and what
 * each way of looking at the list holds. No fetching.
 */

const STATUS: Readonly<Record<WeddingProjectStatus, { label: string; tone: StatusTone }>> = {
  setup: { label: "Setting up", tone: "warning" },
  planning: { label: "Planning", tone: "info" },
  approvals: { label: "With the client", tone: "warning" },
  pre_production: { label: "Getting ready", tone: "info" },
  ready: { label: "Ready", tone: "success" },
  live: { label: "Happening now", tone: "brand" },
  closure: { label: "Closing", tone: "info" },
  closed: { label: "Finished", tone: "neutral" },
  on_hold: { label: "On hold", tone: "neutral" },
};

/** Where a wedding stands, as its chip reads. */
export function weddingStatus(status: WeddingProjectStatus): { label: string; tone: StatusTone } {
  return STATUS[status];
}

/** The page of one wedding. */
export const weddingHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]",
  params: { projectId },
});

/** The page that changes one wedding. */
export const weddingEditHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/edit",
  params: { projectId },
});

/** The page of the people on one wedding. */
export const weddingPeopleHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/people",
  params: { projectId },
});

/** The page of where one wedding happens: its hotels and other venues. */
export const weddingHotelsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/hotels",
  params: { projectId },
});

/** The page of one wedding's functions, by day. */
export const weddingFunctionsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/functions",
  params: { projectId },
});

/** The page of one wedding's budget, line by line. */
export const weddingBudgetHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/budget",
  params: { projectId },
});

/** The page of one line of a budget. */
export const weddingBudgetLineHref = (projectId: string, lineId: string): Href => ({
  pathname: "/weddings/[projectId]/budget/[lineId]",
  params: { projectId, lineId },
});

/** The page of one wedding's contracts: with the client, the hotels and the vendors. */
export const weddingContractsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/contracts",
  params: { projectId },
});

/** The page of one contract. */
export const weddingContractHref = (projectId: string, contractId: string): Href => ({
  pathname: "/weddings/[projectId]/contracts/[contractId]",
  params: { projectId, contractId },
});

/** The page of one wedding's designs. */
export const weddingDesignsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/designs",
  params: { projectId },
});

/** One design of a wedding, on a page of its own. */
export const weddingDesignHref = (projectId: string, designId: string): Href => ({
  pathname: "/weddings/[projectId]/designs/[designId]",
  params: { projectId, designId },
});

/** The page of one wedding's files, whatever each hangs on. */
export const weddingFilesHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/files",
  params: { projectId },
});

/** The page of what one wedding's guests will be sent. */
export const weddingInvitationsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/invitations",
  params: { projectId },
});

/** The menus of a wedding: its tab of the page. */
export const weddingMenusHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/menus",
  params: { projectId },
});

/** The console of a wedding's day (TW-76). */
export const weddingTodayHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/today",
  params: { projectId },
});

/** What happens when at a wedding's functions (TW-73). */
export const weddingRunOfShowHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/run-of-show",
  params: { projectId },
});

/** Who of the team is where at a wedding, and when (TW-72). */
export const weddingRosterHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/roster",
  params: { projectId },
});

/** What goes wrong at a wedding, and who has it (TW-75). */
export const weddingIncidentsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/incidents",
  params: { projectId },
});

/** Who performs at a wedding's functions, and what each stage needs (TW-64). */
export const weddingProductionHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/production",
  params: { projectId },
});

/** What has to be right before a wedding's functions go live (TW-74). */
export const weddingReadinessHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/readiness",
  params: { projectId },
});

/** The rooms its hotels hold for a wedding: its tab of the page. */
export const weddingRoomsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/rooms",
  params: { projectId },
});

/** One menu of a wedding, on a page of its own. */
export const weddingMenuHref = (projectId: string, menuId: string): Href => ({
  pathname: "/weddings/[projectId]/menus/[menuId]",
  params: { projectId, menuId },
});

/** One invitation of a wedding, on a page of its own. */
export const weddingInvitationHref = (projectId: string, invitationId: string): Href => ({
  pathname: "/weddings/[projectId]/invitations/[invitationId]",
  params: { projectId, invitationId },
});

/** The page of the vendors one wedding is offered. */
export const weddingVendorsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/vendors",
  params: { projectId },
});

/** One vendor offered to a wedding, on a page of its own. */
export const weddingVendorHref = (projectId: string, optionId: string): Href => ({
  pathname: "/weddings/[projectId]/vendors/[optionId]",
  params: { projectId, optionId },
});

/** The page of what one wedding's client pays, and of what its hotels and vendors ask for. */
export const weddingPaymentsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/payments",
  params: { projectId },
});

/** The page of one part its client pays in. */
export const weddingMilestoneHref = (projectId: string, milestoneId: string): Href => ({
  pathname: "/weddings/[projectId]/payments/[milestoneId]",
  params: { projectId, milestoneId },
});

/** The page of one invoice from a hotel or a vendor. */
export const weddingBillHref = (projectId: string, billId: string): Href => ({
  pathname: "/weddings/[projectId]/bills/[billId]",
  params: { projectId, billId },
});

/** The page of what one wedding's family asks of AMPM. */
export const weddingRequestsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/requests",
  params: { projectId },
});

/** The page of what one wedding's family is asked to decide. */
export const weddingApprovalsHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/approvals",
  params: { projectId },
});

/** The page of one function. */
export const weddingFunctionHref = (projectId: string, functionId: string): Href => ({
  pathname: "/weddings/[projectId]/functions/[functionId]",
  params: { projectId, functionId },
});

/** What someone reads at an address of the weddings while they are switched off. */
export const WEDDINGS_OFF = {
  icon: "lock",
  title: "Weddings aren’t open yet",
  description: "They show in the menu once AMPM switches them on.",
} as const;

/** What a wedding that is not there means, or one that is not this person's: the server never says which. */
export const WEDDING_NOT_FOUND = {
  title: "This wedding isn’t here",
  description: "The link may be old, or it isn’t one of your weddings.",
} as const;

const DAY_MS = 86_400_000;
/** From here a countdown reads better in months: "In 98 days", then "In 4 months" (Admin-Weddings). */
const MONTHS_FROM_DAYS = 100;

type Span = Pick<WeddingProjectSummary, "dateFrom" | "dateTo">;

/** Whole months from one day to a later one: 6 Nov to 5 Mar is 3, to 6 Mar is 4. */
function monthsBetween(from: Date, to: Date): number {
  const months =
    (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  return to.getUTCDate() < from.getUTCDate() ? months - 1 : months;
}

/**
 * How far off a wedding is, by India's calendar: "In 4 months", "In 8 days", "Tomorrow", "Now" from its
 * first day to its last, then "Over".
 *
 * @example
 * startsIn({ dateFrom: "2026-11-14", dateTo: "2026-11-15" }, new Date("2026-11-06T09:00:00Z")); // "In 8 days"
 */
export function startsIn({ dateFrom, dateTo }: Span, now: Date): string {
  const today = indiaDate(now);
  const first = new Date(`${dateFrom}T00:00:00.000Z`);
  if (Date.parse(`${dateTo}T00:00:00.000Z`) < today.getTime()) return "Over";
  const days = Math.round((first.getTime() - today.getTime()) / DAY_MS);
  if (days <= 0) return "Now";
  if (days === 1) return "Tomorrow";
  if (days < MONTHS_FROM_DAYS) return `In ${days} days`;
  return `In ${monthsBetween(today, first)} months`;
}

/** The same as a page about the wedding says it: "98 days to go", "Starts tomorrow", "Happening now". */
export function daysToGo(span: Span, now: Date): string {
  const starts = startsIn(span, now);
  if (starts === "Now") return "Happening now";
  if (starts === "Over") return "Over";
  if (starts === "Tomorrow") return "Starts tomorrow";
  const days = (Date.parse(`${span.dateFrom}T00:00:00.000Z`) - indiaDate(now).getTime()) / DAY_MS;
  return `${Math.round(days)} days to go`;
}

/** Whether a wedding has begun and is not over, which a phone's card marks in gold. */
export const isNow = (span: Span, now: Date): boolean => startsIn(span, now) === "Now";

/** "14 to 15 Nov, Jaipur"; the days alone while no place is chosen. */
export function whenAndWhere(wedding: WeddingProjectSummary, now: Date): string {
  const days = formatShortDayRange(wedding.dateFrom, wedding.dateTo, now);
  return wedding.destination ? `${days}, ${wedding.destination.name}` : days;
}

/** The days a record keeps, year and all: "12 to 14 Feb 2027". */
export const weddingDays = ({ dateFrom, dateTo }: Span): string => formatDayRange(dateFrom, dateTo);

/** Under the couple's names: "The Lake Pavilion, Udaipur. 12 to 14 February 2027. Run by Ritu Kapoor." */
export function whereWhenWho(wedding: WeddingProjectStaffView): string {
  const { primaryHotel, destination } = wedding;
  const where = [primaryHotel?.name, destination?.name].filter(Boolean).join(", ");
  const parts = [where, weddingDays(wedding), `Run by ${wedding.projectLead.name}`];
  return `${parts.filter(Boolean).join(". ")}.`;
}

/** Beside a wedding whose large changes somebody has still to look at (D-327): "2 changes to look at". */
export function changesMark({
  changesToLookAt: count,
}: Pick<WeddingProjectSummary, "changesToLookAt">): string | null {
  if (count === 0) return null;
  return `${count} ${count === 1 ? "change" : "changes"} to look at`;
}

/** What a screen reader hears for one wedding of the list. */
export function weddingRowSummary(wedding: WeddingProjectSummary, now: Date): string {
  return [
    wedding.name,
    whenAndWhere(wedding, now),
    startsIn(wedding, now),
    areDatesOpen(wedding) ? "dates not fixed" : null,
    weddingStatus(wedding.status).label,
    changesMark(wedding),
    `run by ${wedding.projectLead.name}`,
  ]
    .filter(Boolean)
    .join(", ");
}
