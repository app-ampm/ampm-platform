import {
  capitalised,
  countWord,
  formatDayRange,
  indiaDay,
  listInWords,
  type ClientFamilyMember,
  type ClientTeamMember,
  type ClientTeamWork,
  type ClientWeddingView,
} from "@ampm/core";
import type { Href } from "expo-router";

import { areDatesOpen } from "@/features/weddings/dates-open";
import { representativeRole } from "@/features/weddings/wedding-people.format";

/*
 * The words of a wedding as its own family reads it (CP-20, CP-21, D-315): how far off it is, where, what
 * each of AMPM's people does. Those of its functions are in `family-function.format.ts`. No fetching.
 */

const DAY_MS = 86_400_000;

/** Whole days from one YYYY-MM-DD day to another. */
const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

type Dates = Pick<ClientWeddingView, "dateFrom" | "dateTo">;

/** The family's programme of one of their weddings (CP-22), the first page of its tab. */
export const ownWeddingHref = (projectId: string): Href => ({
  pathname: "/portal/wedding",
  params: { wedding: projectId },
});

/** What is settled of it, where it happens and who is on it (CP-21). */
export const aboutWeddingHref = (projectId: string): Href => ({
  pathname: "/portal/wedding/about",
  params: { wedding: projectId },
});

/** What it costs them and what they pay (CP-24). */
export const weddingBudgetHref = (projectId: string): Href => ({
  pathname: "/portal/wedding/budget",
  params: { wedding: projectId },
});

/** One line of that budget (CP-25). */
export const budgetLineHref = (projectId: string, lineId: string): Href => ({
  pathname: "/portal/wedding/budget/[lineId]",
  params: { lineId, wedding: projectId },
});

/** The vendors AMPM sent them (CP-26). */
export const familyVendorsHref = (projectId: string): Href => ({
  pathname: "/portal/wedding/vendors",
  params: { wedding: projectId },
});

/** Those sent for one kind of work, side by side, to choose from (CP-26). */
export const chooseVendorHref = (projectId: string, workKey: string): Href => ({
  pathname: "/portal/wedding/vendors/choose",
  params: { wedding: projectId, work: workKey },
});

/** One of them: its work, its price, and what is said about it (CP-27). */
export const familyVendorHref = (projectId: string, optionId: string): Href => ({
  pathname: "/portal/wedding/vendors/[optionId]",
  params: { optionId, wedding: projectId },
});

/** What AMPM designs for them (CP-28). */
export const familyDesignsHref = (projectId: string): Href => ({
  pathname: "/portal/wedding/designs",
  params: { wedding: projectId },
});

/** One design: its versions, what is said on them, and their answer (CP-29). */
export const familyDesignHref = (projectId: string, designId: string): Href => ({
  pathname: "/portal/wedding/designs/[designId]",
  params: { designId, wedding: projectId },
});

/** Who comes to it (CP-31). */
export const familyGuestsHref = (projectId: string): Href => ({
  pathname: "/portal/wedding/guests",
  params: { wedding: projectId },
});

/** What is served at its functions (CP-34). */
export const familyMenusHref = (projectId: string): Href => ({
  pathname: "/portal/wedding/menus",
  params: { wedding: projectId },
});

/** One menu: every dish of its versions, and their answer. */
export const familyMenuHref = (projectId: string, menuId: string): Href => ({
  pathname: "/portal/wedding/menus/[menuId]",
  params: { menuId, wedding: projectId },
});

/** What their guests will be sent (CP-30). */
export const familyInvitationsHref = (projectId: string): Href => ({
  pathname: "/portal/wedding/invitations",
  params: { wedding: projectId },
});

/** One invitation: its pictures, its words for each side, and their answer. */
export const familyInvitationHref = (projectId: string, invitationId: string): Href => ({
  pathname: "/portal/wedding/invitations/[invitationId]",
  params: { invitationId, wedding: projectId },
});

/** Its files, and its programme to keep (CP-38). */
export const familyFilesHref = (projectId: string): Href => ({
  pathname: "/portal/wedding/files",
  params: { wedding: projectId },
});

/** One payment for it (CP-25). */
export const paymentHref = (milestoneId: string): Href => ({
  pathname: "/portal/wedding/payments/[milestoneId]",
  params: { milestoneId },
});

/** The wedding the home and the tab open on: the first that is not finished, or else the first. */
export const mainWedding = (
  weddings: readonly ClientWeddingView[],
): ClientWeddingView | undefined =>
  weddings.find(({ status }) => status !== "closed") ?? weddings[0];

/** What the countdown on a client's home says. */
export interface Countdown {
  /** "98", or "Today" while it is on. */
  readonly big: string;
  readonly isWord: boolean;
  /** "days to go", "is day 2 of 3". */
  readonly line: string;
}

/**
 * How many days are left, by India's calendar; the day of the wedding once it has begun. Null when nothing
 * is counted: after it, and while it is on hold, when the days may move.
 *
 * @example
 * countdown(wedding, new Date()); // { big: "98", isWord: false, line: "days to go" }
 */
export function countdown(
  { status, dateFrom, dateTo }: Dates & Pick<ClientWeddingView, "status">,
  now: Date,
): Countdown | null {
  const today = indiaDay(now);
  if (status === "on_hold" || status === "closed" || today > dateTo) return null;
  if (today < dateFrom) {
    const days = daysBetween(today, dateFrom);
    return { big: String(days), isWord: false, line: days === 1 ? "day to go" : "days to go" };
  }
  const length = daysBetween(dateFrom, dateTo) + 1;
  const day = daysBetween(dateFrom, today) + 1;
  return {
    big: "Today",
    isWord: true,
    line: length === 1 ? "is the day" : `is day ${day} of ${length}`,
  };
}

/** "12 to 14 Feb 2027", and that it is not fixed while it may still move. */
export function weddingDates(
  wedding: Dates & Pick<ClientWeddingView, "datesTentative" | "status">,
): string {
  const days = formatDayRange(wedding.dateFrom, wedding.dateTo);
  return areDatesOpen(wedding) ? `${days}, not fixed yet` : days;
}

type Place = Pick<ClientWeddingView, "destination" | "primaryHotel">;

/** "Raj Niwas Palace, Udaipur"; the place once where the hotel's own name has it. Null while neither is known. */
export function weddingPlace({ destination, primaryHotel }: Place): string | null {
  const hotel = primaryHotel?.name ?? null;
  const place = destination?.name ?? null;
  if (hotel && place && hotel.toLowerCase().includes(place.toLowerCase())) return hotel;
  return [hotel, place].filter(Boolean).join(", ") || null;
}

/** "Three days in Udaipur"; the wedding's name while no place is chosen. */
export function weddingTitle({ name, destination, dateFrom, dateTo }: ClientWeddingView): string {
  if (!destination) return name;
  const days = daysBetween(dateFrom, dateTo) + 1;
  const count = days === 1 ? "one day" : `${countWord(days)} days`;
  return capitalised(`${count} in ${destination.name}`);
}

/** Under it: "Raj Niwas Palace, 12 to 14 Feb 2027." */
export function weddingSubtitle(wedding: ClientWeddingView): string {
  const where = wedding.primaryHotel?.name;
  const dates = weddingDates(wedding);
  return `${where ? `${where}, ` : ""}${dates}.`;
}

const WORK: Readonly<Record<ClientTeamWork, string>> = {
  planning: "planning",
  design: "design",
  vendors: "vendors",
  guests: "guests",
  travel: "rooms and cars",
  hotels: "hotels",
  plan: "your plan",
  payments: "payments",
};

/**
 * What one of AMPM's people does, as the family is told it: "Runs your wedding", "Design", "Guests, rooms
 * and cars".
 */
export function teamWork({ isLead, works }: Pick<ClientTeamMember, "isLead" | "works">): string {
  if (isLead) return "Runs your wedding";
  if (works.length === 0) return "On your wedding’s team";
  return capitalised(listInWords(works.map((work) => WORK[work])));
}

const firstWord = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/** "Ritu", "Ritu and Ishaan", "Ritu, Ishaan and 3 more": who to say is on it, whoever runs it first. */
export function teamNames(team: readonly Pick<ClientTeamMember, "name">[]): string {
  const names = team.map(({ name }) => firstWord(name));
  const rest = names.length - 2;
  return listInWords(rest > 0 ? [...names.slice(0, 2), `${rest} more`] : names);
}

/** Who one of the family is to the couple, and that they decide: "Father of the bride, has the final say". */
export function familyRole({
  relation,
  represents,
  isDecisionMaker,
}: Pick<ClientFamilyMember, "relation" | "represents" | "isDecisionMaker">): string {
  const who = representativeRole({ relation, clientSide: represents?.side ?? null });
  return isDecisionMaker ? `${who}, has the final say` : who;
}
