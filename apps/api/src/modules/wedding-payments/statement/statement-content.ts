import {
  clientAmount,
  formatAmount,
  formatDay,
  indiaDay,
  isPaymentLate,
  type BudgetLineClientView,
  type ClientBudget,
  type FamilyMilestone,
  type FamilyPayments,
  type Money,
  type PaymentMethod,
} from "@ampm/core";

import type { PdfFigure } from "../../../pdf/pdf-sheet.js";
import type { PdfRow, PdfTable } from "../../../pdf/pdf-table.js";

/*
 * What a family's budget statement says (CP-24, D-326), as words that are ready to print. It is made from the two
 * answers the family reads on its own pages and from nothing else, so it can never say more than they do (AC-36.1).
 */

const NONE = "–";
const NOT_YET = "Not yet";
const THE_REST = "The rest";
const WHOLE_WEDDING = "The whole wedding";

const METHOD: Readonly<Record<PaymentMethod, string>> = {
  gateway: "Online",
  bank_transfer: "Bank transfer",
  upi: "UPI",
  cheque: "Cheque",
  cash: "Cash",
};

export interface StatementOf {
  /** The wedding's name, as the family reads it. */
  readonly wedding: string;
  readonly budget: ClientBudget;
  readonly payments: Pick<FamilyPayments, "reference" | "milestones">;
}

export interface StatementContent {
  readonly title: string;
  readonly about: string;
  readonly figures: readonly PdfFigure[];
  /** Null while no line is shared with the family. */
  readonly lines: PdfTable | null;
  /** Null while AMPM has asked for nothing. */
  readonly milestones: PdfTable | null;
  /** Null while nothing has come. */
  readonly received: PdfTable | null;
  readonly foot: string;
}

const price = ({ minor }: Pick<Money, "minor">): string => formatAmount(clientAmount(minor));
const add = (amounts: readonly Money[]): Money => ({
  minor: amounts.reduce((sum, { minor }) => sum + minor, 0),
  currency: "INR",
});

/** What a line says is planned, and what is approved, in the columns that are shown. */
function amountsOf(
  { planned, approved }: { readonly planned: string; readonly approved: string },
  { showsPlanned }: Pick<ClientBudget, "showsPlanned">,
): string[] {
  return showsPlanned ? [planned, approved] : [approved];
}

const lineRow = (line: BudgetLineClientView, budget: ClientBudget): PdfRow => ({
  cells: [
    line.title,
    ...amountsOf(
      {
        planned: line.estimate ? price(line.estimate) : NONE,
        approved: line.approved ? price(line.approved) : NOT_YET,
      },
      budget,
    ),
  ],
  detail: line.function?.name ?? WHOLE_WEDDING,
});

/** The lines by category, each with what its own lines come to, and what all of them do. */
function linesTable(budget: ClientBudget): PdfTable | null {
  const { lines, total } = budget;
  if (lines.length === 0) return null;
  const sumRow = (name: string, planned: Money, approved: string): string[] => [
    name,
    ...amountsOf({ planned: price(planned), approved }, budget),
  ];
  const groups = budget.byCategory.flatMap(
    ({ category: { id, name }, planned, approved }): PdfRow[] => [
      {
        kind: "group",
        cells: sumRow(name, planned, approved.minor > 0 ? price(approved) : NOT_YET),
      },
      ...lines.filter(({ category }) => category.id === id).map((line) => lineRow(line, budget)),
    ],
  );
  return {
    columns: [
      { header: "What it’s for", share: 5 },
      ...(budget.showsPlanned ? ([{ header: "Planned", share: 2, align: "right" }] as const) : []),
      { header: "Approved by you", share: 2, align: "right" },
    ],
    rows: [
      ...groups,
      { kind: "total", cells: sumRow("In all", total.planned, price(total.approved)) },
    ],
  };
}

function standing(milestone: FamilyMilestone, now: Date): string {
  const { status, received } = milestone;
  if (status === "paid") return "Paid";
  if (status === "waived") return "Nothing to pay";
  if (received.minor > 0) return `${price(received)} paid`;
  if (status === "pending") return NOT_YET;
  return isPaymentLate(milestone, now) ? "Late" : "To pay";
}

function milestonesTable(milestones: readonly FamilyMilestone[], now: Date): PdfTable | null {
  if (milestones.length === 0) return null;
  const rows = milestones.map((milestone): PdfRow => {
    const { name, invoice, dueDate, amount } = milestone;
    return {
      cells: [
        name,
        dueDate ? formatDay(dueDate) : NONE,
        amount ? price(amount) : THE_REST,
        standing(milestone, now),
      ],
      ...(invoice ? { detail: `Invoice ${invoice.number}` } : {}),
    };
  });
  return {
    columns: [
      { header: "Milestone", share: 4 },
      { header: "Due", share: 2 },
      { header: "Amount", share: 2, align: "right" },
      { header: "Now", share: 2, align: "right" },
    ],
    rows,
  };
}

/** Every payment AMPM has, the first first, with what it gave back of one. */
function receivedTable(milestones: readonly FamilyMilestone[]): PdfTable | null {
  const paid = milestones
    .flatMap(({ name, payments }) => payments.map((payment) => ({ name, ...payment })))
    .sort((one, other) => one.paidOn.localeCompare(other.paidOn));
  if (paid.length === 0) return null;
  const rows = paid.map(({ name, paidOn, method, amount, givenBack }): PdfRow => ({
    cells: [formatDay(paidOn), name, METHOD[method], price(amount)],
    ...(givenBack.minor > 0 ? { detail: `${price(givenBack)} given back` } : {}),
  }));
  const kept = add(milestones.map(({ received }) => received));
  return {
    columns: [
      { header: "Paid on", share: 3 },
      { header: "For", share: 3 },
      { header: "How", share: 2 },
      { header: "Amount", share: 2, align: "right" },
    ],
    rows: [...rows, { kind: "total", cells: ["Paid in all", "", "", price(kept)] }],
  };
}

/**
 * The statement of one wedding, as it stands now.
 *
 * @example
 * statementContent({ wedding: "Rhea & Aarav", budget, payments }, new Date()).figures;
 * // [{ label: "Planned", value: "₹60,00,000" }, …]
 */
export function statementContent(
  { wedding, budget, payments }: StatementOf,
  now: Date,
): StatementContent {
  const { reference, milestones } = payments;
  const { planned, approved } = budget.total;
  const received = add(milestones.map((milestone) => milestone.received));
  const day = formatDay(indiaDay(now));
  return {
    title: wedding,
    about: `Your wedding’s budget and payments as they stood on ${day}. Reference ${reference}.`,
    figures: [
      ...(budget.showsPlanned ? [{ label: "Planned", value: price(planned) }] : []),
      { label: "Approved by you", value: price(approved) },
      { label: "Paid", value: price(received) },
    ],
    lines: linesTable(budget),
    milestones: milestonesTable(milestones, now),
    received: receivedTable(milestones),
    foot: `${reference}, ${day}. This is a summary, not an invoice.`,
  };
}
