import { formatDay, indiaDay, type FamilyMilestone, type Money } from "@ampm/core";

import type { PdfFigure } from "../../../pdf/pdf-sheet.js";
import type { PdfTable } from "../../../pdf/pdf-table.js";
import { add, milestonesTable, price, receivedTable } from "./payment-tables.js";

/*
 * What a family's closing statement says once its wedding is settled (TW-84, D-426), as words that are ready to print. It is
 * made from the milestones as the family reads them and from nothing else, so no cost of AMPM's has a way in (AC-15.4).
 */

export interface ClosingOf {
  /** The wedding's name, as the family reads it. */
  readonly wedding: string;
  readonly reference: string;
  readonly milestones: readonly FamilyMilestone[];
}

export interface ClosingContent {
  readonly title: string;
  readonly about: string;
  readonly figures: readonly PdfFigure[];
  /** Null when AMPM asked for nothing. */
  readonly milestones: PdfTable | null;
  /** Null when nothing has come. */
  readonly received: PdfTable | null;
  readonly foot: string;
}

/** What is still to come on a milestone: more than was asked for one pays for no other. */
function leftOn(milestone: FamilyMilestone): Money[] {
  const { minor } = milestone.received;
  return invoicedFor(milestone).map((asked) => ({
    ...asked,
    minor: Math.max(asked.minor - minor, 0),
  }));
}

/** What a milestone was invoiced for; of one AMPM let go only what had been paid, since nobody owes the rest. */
function invoicedFor({ invoice, status, received }: FamilyMilestone): Money[] {
  if (!invoice) return [];
  const { amount } = invoice;
  return [status === "waived" && received.minor < amount.minor ? received : amount];
}

/**
 * The closing statement of one wedding, as it stands now.
 *
 * @example
 * closingContent({ wedding: "Rhea & Aarav", reference: "WED-2026-0007", milestones }, new Date()).figures;
 * // [{ label: "Invoiced", value: "₹60,00,000" }, …]
 */
export function closingContent(
  { wedding, reference, milestones }: ClosingOf,
  now: Date,
): ClosingContent {
  const invoiced = add(milestones.flatMap(invoicedFor));
  const received = add(milestones.map((milestone) => milestone.received));
  const day = formatDay(indiaDay(now));
  const left = add(milestones.flatMap(leftOn));
  return {
    title: wedding,
    about: `What your wedding came to, as it stood on ${day}. Reference ${reference}.`,
    figures: [
      { label: "Invoiced", value: price(invoiced) },
      { label: "Paid", value: price(received) },
      { label: "Left to pay", value: price(left) },
    ],
    milestones: milestonesTable(milestones, now),
    received: receivedTable(milestones),
    foot: `${reference}, ${day}. This is a summary, not an invoice.`,
  };
}
