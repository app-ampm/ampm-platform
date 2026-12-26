import {
  formatDay,
  type AccountLeft,
  type ClosingFinanceRow,
  type ClosingReportRow,
  type FunctionReportRow,
} from "@ampm/core";

import { accountChip } from "@/features/closing/closing.format";
import { costText, percentText } from "@/features/wedding-budget/budget.format";

import type { RowChip } from "./report-rows";

/* What one row of the reports on running and closing weddings says, cell by cell (D-430). No React, no fetching. */

/** How far the checks of a function are: "8 of 12, 1 stuck". */
export function checksText({ checks }: FunctionReportRow): string {
  const { total, met, stuck } = checks;
  if (total === 0) return "None yet";
  return `${met} of ${total}${stuck > 0 ? `, ${stuck} stuck` : ""}`;
}

/** How long its run of show is, and how much of it is over once the function has begun: "9 of 14 over". */
export function cuesText({ cues, readiness }: FunctionReportRow): string {
  const { total, done, skipped } = cues;
  if (total === 0) return "None yet";
  if (readiness !== "live" && readiness !== "completed") return String(total);
  return `${done + skipped} of ${total} over`;
}

/** What the crew holds: "Version 3", and that the sheet says something else since. */
export function crewText({ sent }: FunctionReportRow): string {
  if (!sent) return "Not sent yet";
  return `Version ${sent.version}${sent.isBehind ? ", changed since" : ""}`;
}

/** When a function began: "On time", "25 minutes late"; a dash until then. */
export function beganText({ minutesLate }: FunctionReportRow): string {
  if (minutesLate === null) return "—";
  if (minutesLate === 0) return "On time";
  if (minutesLate < 120) return `${minutesLate} minutes late`;
  return `${Math.round(minutesLate / 60)} hours late`;
}

/** What went wrong at a wedding: "2 to fix, 1 serious", "3 fixed". */
export function incidentsText({ incidents }: ClosingReportRow): string {
  const { open, serious, fixed } = incidents;
  if (open === 0) return fixed === 0 ? "None" : `${fixed} fixed`;
  return `${open} to fix${serious > 0 ? `, ${serious} serious` : ""}`;
}

/** How far a wedding is from being closed. */
export function closingText({ closing }: ClosingReportRow): string {
  if (!closing) return "Not yet";
  if (closing.closedOn) return `Closed ${formatDay(closing.closedOn)}`;
  return closing.left === 0 ? "Ready to close" : `${closing.left} left`;
}

/** Where the final account of a wedding stands. What moved since it was prepared is on the wedding's own page. */
export const accountRowChip = ({ account }: ClosingReportRow): RowChip =>
  accountChip({ status: account, hasMoved: false });

/** What a wedding leaves AMPM: "₹6,44,000, 16.1%"; a dash before its account is prepared. */
export function leftText(left: AccountLeft | null): string {
  if (!left) return "—";
  const share = left.marginPercent === null ? "" : `, ${percentText(left.marginPercent)}`;
  return `${costText(left.margin)}${share}`;
}

/** Whether a row is the one Finance and the Super Admin are sent, with what the wedding left. */
export const hasLeft = (row: ClosingReportRow | ClosingFinanceRow): row is ClosingFinanceRow =>
  "left" in row;
