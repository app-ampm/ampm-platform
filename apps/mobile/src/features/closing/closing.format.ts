import {
  addDays,
  formatDay,
  indiaDay,
  shiftOf,
  type ClosingList,
  type FinalAccount,
  type Money,
  type WeddingProjectStaffView,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";
import type { Href } from "expo-router";

import { costText, percentText, shiftText } from "@/features/wedding-budget/budget.format";

/* What the page that closes a wedding says (Admin-Closing, TW-84, D-426). Pure words, no fetching. */

export const closingHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/closing",
  params: { projectId },
});

type WeddingDays = Pick<WeddingProjectStaffView, "status" | "dateTo" | "datesTentative">;

/** Whether the wedding's own days are behind it. */
export const isPastItsDays = ({ dateTo }: Pick<WeddingDays, "dateTo">, today: string): boolean =>
  dateTo < today;

/**
 * Under the page's name: when a wedding is closed, or that it is being closed now.
 *
 * @example
 * closingLine(wedding, "2027-01-04"); // "It opens the day after the wedding, 15 Feb 2027."
 */
export function closingLine(wedding: WeddingDays, today: string): string {
  const { status, dateTo, datesTentative } = wedding;
  if (status === "closed") return "This wedding is closed.";
  if (status === "closure") return "The wedding is over. This is what is left to settle.";
  if (isPastItsDays(wedding, today)) return "Start closing it once every function is over.";
  if (datesTentative) return "It opens the day after the wedding.";
  return `It opens the day after the wedding, ${formatDay(addDays(dateTo, 1))}.`;
}

function readingWords(isClosed: boolean, isOver: boolean): string {
  if (!isClosed) return "Closed today, the family could still read and download everything.";
  return isOver
    ? "The family could read and download everything."
    : "The family can still read and download everything.";
}

/**
 * The three cards under the page: closing it, how long its family reads it, and what comes after (Admin-Closing).
 *
 * @example
 * closingDays({ closedOn: null, readUntil: "2027-05-14" }, today)[1]; // { when: "Until 14 May 2027", … }
 */
export function closingDays(
  { closedOn, readUntil }: Pick<ClosingList, "closedOn" | "readUntil">,
  today: string,
) {
  const done = {
    when: `Closed on ${formatDay(closedOn ?? "")}`,
    what: "Nobody can change anything on it any more.",
  };
  const ahead = {
    when: "The day it’s settled",
    what: "You close it. Nobody can change anything after this.",
  };
  return [
    { key: "closing", ...(closedOn ? done : ahead) },
    {
      key: "reading",
      when: `Until ${formatDay(readUntil)}`,
      what: readingWords(closedOn !== null, readUntil < today),
    },
    {
      key: "after",
      when: "After that",
      what: "The family no longer opens it. Nothing is deleted before AMPM says so.",
    },
  ] as const;
}

export interface AccountChip {
  readonly label: string;
  readonly tone: StatusTone;
}

/** Where the account stands. One that says something else since counts as not approved. */
export function accountChip({
  status,
  hasMoved,
}: Pick<FinalAccount, "status" | "hasMoved">): AccountChip {
  if (hasMoved) return { label: "Has changed since", tone: "warning" };
  if (status === "approved") return { label: "Approved", tone: "success" };
  if (status === "reconciled") return { label: "Waits for a yes", tone: "warning" };
  return { label: "Not prepared yet", tone: "neutral" };
}

const byWhom = (verb: string, { by, at }: NonNullable<FinalAccount["prepared"]>): string =>
  `${verb} by ${by.name} on ${formatDay(indiaDay(new Date(at)))}.`;

/**
 * Who prepared the account and who approved it, or where its figures come from.
 *
 * @example
 * accountStory(account); // "Prepared by Farah Shaikh on 10 Jan 2027."
 */
export function accountStory({ prepared, approved }: FinalAccount): string {
  if (approved) return byWhom("Approved", approved);
  if (prepared) return byWhom("Prepared", prepared);
  return "Nothing here is typed. It is added up from the invoices, the payments and the budget.";
}

/** Who sent the account back, and why; null while nobody did. */
export function returnedWords({ returned }: FinalAccount): string | null {
  return returned && `${byWhom("Sent back", returned)} ${returned.reason}`;
}

/**
 * What came since the account was prepared; null while it still says the same.
 *
 * @example
 * movedWords(account); // "₹40,000 more was spent since it was prepared."
 */
export function movedWords({ kept, now }: FinalAccount): string | null {
  const shift = kept && shiftOf(kept, now);
  if (!shift) return null;
  const said = [
    shift.billed.minor !== 0 && `${shiftText(shift.billed)} was invoiced`,
    shift.cost.minor !== 0 && `${shiftText(shift.cost)} was spent`,
  ].filter((part) => part !== false);
  if (said.length === 0) return "A cost went from one side to the other since it was prepared.";
  return `${said.join(" and ")} since it was prepared.`;
}

/** What is left of what was invoiced, with its part of it: "₹4,40,000, 55%". */
export const leftWords = ({ margin, marginPercent }: FinalAccount["now"]): string =>
  marginPercent === null ? costText(margin) : `${costText(margin)}, ${percentText(marginPercent)}`;

/** What AMPM still has to pay on some bills. */
export const restOf = (bills: FinalAccount["unpaid"]): Money => ({
  minor: bills.reduce((sum, { rest }) => sum + rest.minor, 0),
  currency: "INR",
});
