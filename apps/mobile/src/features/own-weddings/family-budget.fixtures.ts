import {
  sumBudget,
  type BudgetLineClientView,
  type ClientApproval,
  type ClientBudget,
  type ClientBudgetLine,
} from "@ampm/core";

import { answered, APPROVAL, YOU } from "../approvals/approvals.fixtures";

/* Test fixtures for one line of a family's own budget, and what they were asked about it. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000b${last.padStart(4, "0")}`;
const rupees = (amount: number) => ({ minor: amount * 100, currency: "INR" as const });

export const LINE_ID = id("1");

/** Asked about ₹2,40,000 for the flowers, for either of the two to answer by 29 December. */
export const FLOWERS_ASK: ClientApproval = {
  ...APPROVAL,
  id: id("a1"),
  recordType: "budget_line",
  recordId: id("b1"),
  title: "Mandap flowers",
  hotel: null,
  amount: rupees(240_000),
  opens: { entityType: "budget_line", entityId: LINE_ID },
  versionNumber: 1,
};

/** The line while that question waits. */
export const ASKED: ClientBudgetLine = {
  line: {
    id: LINE_ID,
    category: { id: id("c1"), name: "Décor" },
    function: { id: id("f1"), name: "Sangeet", typeKey: "sangeet" },
    title: "Mandap flowers",
    description: "Marigold and jasmine",
    estimate: rupees(240_000),
    approved: null,
    status: "proposed",
    waitingApprovalId: FLOWERS_ASK.id,
  },
  showsPlanned: true,
  vendorPrice: null,
  asks: [{ description: "Marigold and jasmine", approval: FLOWERS_ASK }],
};

/** The same once the reader has said yes. */
export const AGREED: ClientBudgetLine = {
  line: { ...ASKED.line, approved: rupees(240_000), status: "approved", waitingApprovalId: null },
  showsPlanned: true,
  vendorPrice: null,
  asks: [
    {
      description: "Marigold and jasmine",
      approval: {
        ...FLOWERS_ASK,
        status: "approved",
        canDecide: false,
        decidedAt: "2026-12-21T06:30:00.000Z",
        answers: [answered({ approver: YOU })],
      },
    },
  ],
};

/** Still only planned: nobody has been asked. */
export const PLANNED: ClientBudgetLine = {
  line: { ...ASKED.line, status: "draft", waitingApprovalId: null },
  showsPlanned: true,
  vendorPrice: null,
  asks: [],
};

const VENUE = { id: id("c2"), name: "Venue and rooms" };

/** The palace, agreed at less than was planned. */
export const PALACE_LINE: BudgetLineClientView = {
  id: id("2"),
  category: VENUE,
  function: null,
  title: "Raj Niwas Palace, three nights",
  description: null,
  estimate: rupees(4_000_000),
  approved: rupees(3_850_000),
  status: "approved",
  waitingApprovalId: null,
};

/** Their budget with these lines in it, summed as the server does. */
export function budgetOf(
  lines: readonly BudgetLineClientView[],
  { showsPlanned = true }: { readonly showsPlanned?: boolean } = {},
): ClientBudget {
  const categories = [...new Map(lines.map(({ category }) => [category.id, category])).values()];
  return {
    lines: [...lines],
    total: sumBudget(lines),
    byCategory: categories.map((category) => ({
      category,
      ...sumBudget(lines.filter((line) => line.category.id === category.id)),
    })),
    byFunction: [],
    showsPlanned,
  };
}

/** The palace, agreed, and the flowers that wait for their yes. */
export const BUDGET = budgetOf([PALACE_LINE, ASKED.line]);
