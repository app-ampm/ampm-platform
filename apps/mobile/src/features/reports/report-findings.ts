import {
  capitalised,
  clientAmount,
  countWord,
  formatLongAmount,
  type AnswerReport,
  type BudgetReport,
  type GuestReport,
  type HotelRequestReport,
  type MarginReport,
  type ProgressReport,
  type VendorReport,
} from "@ampm/core";

/*
 * What a report's numbers say (Admin-Reports, D-342): each card and each page is titled with its finding, and a note
 * under the bars says the rest. None is asked for while a report has nothing in it. No React, no fetching.
 */

type Progress = ProgressReport["summary"];
type Answers = AnswerReport["summary"];
type Guests = GuestReport["summary"];
type Budgets = BudgetReport["summary"];
type Margins = MarginReport["summary"];
type Vendors = VendorReport["summary"];
type HotelRequests = HotelRequestReport["summary"];

const isAre = (count: number): string => (count === 1 ? "is" : "are");
const counted = (count: number, one: string, many: string): string =>
  `${countWord(count)} ${count === 1 ? one : many}`;
/** "two of five weddings", "both weddings", "the wedding". */
function someOf(part: number, whole: number, one: string, many: string): string {
  if (whole === 1) return `the ${one}`;
  if (part === whole) return whole === 2 ? `both ${many}` : `all ${countWord(whole)} ${many}`;
  return `${countWord(part)} of ${countWord(whole)} ${many}`;
}
const sentences = (...said: readonly (string | null)[]): string | null =>
  said.filter((each) => each !== null).join(" ") || null;

/**
 * @example
 * progressFinding(summary); // "Two of five weddings have something late"
 */
export function progressFinding({ weddings, withLate }: Progress): string {
  if (withLate === 0) return "Nothing is late on any wedding";
  const some = someOf(withLate, weddings, "wedding", "weddings");
  return capitalised(`${some} ${withLate === 1 ? "has" : "have"} something late`);
}

export const progressNote = ({ weddings }: Progress): string =>
  `${capitalised(counted(weddings, "wedding", "weddings"))} in all.`;

export const answersGiven = ({ approved, changesAsked, declined }: Answers): number =>
  approved + changesAsked + declined;

/**
 * @example
 * answersFinding(summary); // "Families usually answer in three days"
 */
export function answersFinding(summary: Answers): string {
  const { usualDays, waiting } = summary;
  if (usualDays === null)
    return `${capitalised(counted(waiting, "answer", "answers"))} to wait for`;
  if (usualDays === 0) return "Families usually answer the same day";
  return `Families usually answer in ${counted(usualDays, "day", "days")}`;
}

export function answersNote(summary: Answers): string | null {
  const { inTime, late } = summary;
  const given = answersGiven(summary);
  const came = `${inTime} of ${given} ${given === 1 ? "answer" : "answers"} came in time.`;
  return sentences(given > 0 ? came : null, late > 0 ? `${late} ${isAre(late)} late now.` : null);
}

/**
 * How many households are still to be heard from: whoever runs the replies calls households, not guests.
 *
 * @example
 * guestsFinding(summary); // "Nine of 48 households have still to answer"
 */
export function guestsFinding({ households: { invited, waiting } }: Guests): string {
  if (waiting === 0) return "Everybody has answered";
  const some = someOf(waiting, invited, "household", "households");
  return capitalised(`${some} ${waiting === 1 ? "has" : "have"} still to answer`);
}

export const guestsNote = ({ people: { invited, coming } }: Guests): string =>
  `${coming} of ${invited} ${invited === 1 ? "guest is" : "guests are"} coming to something.`;

/**
 * How much of what they approved the families have paid.
 *
 * @example
 * budgetFinding(summary); // "Families have paid 15% of what they approved"
 */
export function budgetFinding({ approved, received }: Budgets): string {
  if (approved.minor <= 0) return "Nothing is approved yet";
  if (received.minor <= 0) return "Nothing is paid yet";
  if (received.minor >= approved.minor) return "Families have paid for all they approved";
  // Never "0%" of something, nor "100%" while part of it is still to come.
  const percent = Math.round((received.minor / approved.minor) * 100);
  return `Families have paid ${Math.min(99, Math.max(1, percent))}% of what they approved`;
}

export function budgetNote({ overPlan, late }: Budgets): string | null {
  const said = (minor: number) => formatLongAmount(clientAmount(Math.abs(minor)));
  const side = overPlan.minor > 0 ? "over" : "under";
  return sentences(
    overPlan.minor === 0 ? null : `They approved ${said(overPlan.minor)} ${side} our plan.`,
    late.minor > 0 ? `${said(late.minor)} is late.` : null,
  );
}

/**
 * Whether the weddings leave AMPM what it means to keep. The share itself is never in a title: it stands in the panel
 * that says only the team sees it.
 *
 * @example
 * marginFinding(summary); // "Two weddings are under our 18% margin"
 */
export function marginFinding({ marginPercent, target }: Margins): string {
  if (marginPercent === null || target === null) return "What our weddings leave us";
  const { percent, under } = target;
  if (under === 0) return `Every wedding keeps our ${percent}% margin`;
  const weddings = capitalised(counted(under, "wedding", "weddings"));
  return `${weddings} ${isAre(under)} under our ${percent}% margin`;
}

export function marginNote({ marginPercent, target, uncosted }: Margins): string | null {
  const left = `${counted(uncosted, "approved line has", "approved lines have")} no cost yet, so`;
  return sentences(
    marginPercent === null ? "Nothing that was approved has a cost yet." : null,
    marginPercent !== null && uncosted > 0
      ? `${capitalised(left)} ${uncosted === 1 ? "it isn’t" : "they aren’t"} counted.`
      : null,
    target === null ? "A Super Admin can set our target in Settings, under Rules." : null,
  );
}

/**
 * @example
 * vendorsFinding(summary); // "Three of five vendors chosen have signed"
 */
export function vendorsFinding({ chosen, signed }: Vendors): string {
  if (chosen === 0) return "No vendor is chosen yet";
  if (signed === 0) return "No vendor chosen has signed yet";
  const some = someOf(signed, chosen, "vendor", "vendors");
  return capitalised(`${some} chosen ${signed === 1 ? "has" : "have"} signed`);
}

export function vendorsNote({ chosen, withLate, latePayments }: Vendors): string | null {
  if (chosen === 0) return null;
  const owed = capitalised(counted(latePayments, "vendor", "vendors"));
  return sentences(
    withLate === 0
      ? "Nobody is late with what they bring."
      : `${capitalised(countWord(withLate))} ${isAre(withLate)} late with what they bring.`,
    latePayments === 0 ? null : `${owed} ${latePayments === 1 ? "has" : "have"} a bill we owe.`,
  );
}

/** How long a client waits, said as people say it: "within the hour", "in 5 hours", "in 3 days". */
export function waitWords(hours: number): string {
  if (hours === 0) return "within the hour";
  if (hours < 48) return `in ${counted(hours, "hour", "hours")}`;
  return `in ${countWord(Math.round(hours / 24))} days`;
}

/**
 * @example
 * hotelRequestsFinding(summary); // "1 in 4 requests ends in a booking"
 */
export function hotelRequestsFinding({ requests, booked }: HotelRequests): string {
  if (booked === 0) return "No request is a booking yet";
  if (booked === requests) return "Every request became a booking";
  const oneIn = Math.round(requests / booked);
  return oneIn < 2 ? "Most requests become bookings" : `1 in ${oneIn} requests ends in a booking`;
}

export const hotelRequestsNote = ({ usualHoursToReply }: HotelRequests): string | null =>
  usualHoursToReply === null
    ? null
    : `A client usually hears from us ${waitWords(usualHoursToReply)}.`;
