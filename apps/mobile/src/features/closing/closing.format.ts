import {
  addDays,
  capitalised,
  countWord,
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

import type { FactRow } from "@/components/fact-rows";
import { costText, percentText, shiftText } from "@/features/wedding-budget/budget.format";

/* What the page that closes a wedding says (AClosing, AFinal, TW-84, D-426). Pure words, no fetching. */

export const closingHref = (projectId: string): Href => ({
  pathname: "/weddings/[projectId]/closing",
  params: { projectId },
});

type WeddingDays = Pick<WeddingProjectStaffView, "status" | "dateTo" | "datesTentative">;

/** Whether the wedding's own days are behind it. */
export const isPastItsDays = ({ dateTo }: Pick<WeddingDays, "dateTo">, today: string): boolean =>
  dateTo < today;

/** After the wedding's name once its days are over: "ended 14 February 2027". Before that, its days are said. */
export const endedLine = (wedding: Pick<WeddingDays, "dateTo">, today: string) =>
  isPastItsDays(wedding, today) ? `ended ${formatDay(wedding.dateTo)}` : undefined;

/**
 * When a wedding is closed, or that it is being closed now.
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

/**
 * What is left before a wedding can be closed, and what the reader can do about it.
 *
 * @example
 * leftToClose(list, may, 2); // "Three things are open. Settle them, or ask a Super Admin if one can stay open."
 */
export function leftToClose(
  list: Pick<ClosingList, "settled" | "total"> | undefined,
  { canClose, canAnswer }: { readonly canClose: boolean; readonly canAnswer: boolean },
  askable: number,
): string {
  if (!list) return "The wedding is over. This is what is left to settle.";
  const open = list.total - list.settled;
  if (open === 0) {
    return canClose
      ? "Everything is settled. The family is told, and can still read and download all of it."
      : "Everything is settled. Its Project Manager or a Super Admin closes it.";
  }
  const isOne = open === 1;
  const left = isOne ? "One thing is open." : `${capitalised(countWord(open))} things are open.`;
  if (askable === 0) return `${left} The wedding can be closed after that.`;
  const [them, one] = isOne ? ["it", "it"] : ["them", "one"];
  return canAnswer
    ? `${left} Settle ${them}, or let ${one} stay open.`
    : `${left} Settle ${them}, or ask a Super Admin if ${one} can stay open.`;
}

const KEPT: FactRow = {
  key: "kept",
  label: "Kept",
  value: "All of it. Nothing is deleted before AMPM says so",
};

/** How many months lie between two days: 3 from 20 February to 20 May, or to the end of a shorter month. */
function monthsBetween(from: string, to: string): number {
  const months = (day: string): number => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  return months(to) - months(from);
}

/**
 * What closing a wedding does (AClosing). The list's last day of reading is the one it would have closed today.
 *
 * @example
 * afterFacts({ readUntil: "2027-05-20" }, "2027-02-20", true)[1].value; // "Reads it for 3 months, then no longer"
 */
export function afterFacts(
  { readUntil }: Pick<ClosingList, "readUntil">,
  today: string,
  isClosing: boolean,
): readonly FactRow[] {
  const months = monthsBetween(today, readUntil);
  const howLong = `${months} ${months === 1 ? "month" : "months"}`;
  return [
    { key: "changes", label: "Changes", value: "Nobody can change anything" },
    {
      ...{ key: "family", label: "The family" },
      value: `Reads and downloads it for ${howLong}, then no longer`,
      detail: isClosing ? `Until ${formatDay(readUntil)}, if you close it today` : undefined,
    },
    KEPT,
  ];
}

/**
 * What it means that a wedding is closed: since when, and until when its family reads it.
 *
 * @example
 * closedFacts({ closedOn: "2027-02-19", readUntil: "2027-05-19" }, today)[0].value; // "19 February 2027"
 */
export function closedFacts(
  { closedOn, readUntil }: Pick<ClosingList, "closedOn" | "readUntil">,
  today: string,
): readonly FactRow[] {
  const day = formatDay(readUntil);
  return [
    { key: "closed", label: "Closed on", value: closedOn && formatDay(closedOn) },
    { key: "changes", label: "Changes", value: "Nobody can change anything any more" },
    {
      ...{ key: "family", label: "The family" },
      value: readUntil < today ? `Read it until ${day}` : `Reads and downloads it until ${day}`,
    },
    KEPT,
  ];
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

/** The same at the end of its heading: gold where somebody has something to do about it. */
export function accountMark(account: Pick<FinalAccount, "status" | "hasMoved">): AccountChip {
  const { label, tone } = accountChip(account);
  return { label, tone: tone === "warning" ? "danger" : tone };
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
