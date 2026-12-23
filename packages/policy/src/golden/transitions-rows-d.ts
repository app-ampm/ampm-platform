import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 530-545 of docs/permission-matrix.md, written by hand from the document, line by
 * line (src/transitions-rows.golden.test.ts): a wedding's payment milestones and its invoices (D-325). Money
 * coming in or going out moves them, which is the System's; Finance and the Super Admin do the rest.
 */

const FINANCE = ["SA", "FA"] as const;

/**
 * The rows of §7 lines 530-545, in the document's order.
 *
 * @example
 * TRANSITIONS_530_TO_545.find((row) => row.line === 534)?.movers; // ["SA", "FA"]
 */
export const TRANSITIONS_530_TO_545: readonly GoldenTransition[] = [
  // Payment milestone
  {
    line: 530,
    entity: "payment_milestone",
    from: ["pending"],
    to: ["invoiced"],
    system: true,
  },
  {
    line: 531,
    entity: "payment_milestone",
    from: ["pending", "invoiced"],
    to: ["paid"],
    system: true,
  },
  {
    line: 532,
    entity: "payment_milestone",
    from: ["paid"],
    to: ["pending", "invoiced"],
    system: true,
  },
  {
    line: 533,
    entity: "payment_milestone",
    from: ["invoiced"],
    to: ["pending"],
    system: true,
  },
  {
    line: 534,
    entity: "payment_milestone",
    from: ["pending", "invoiced"],
    to: ["waived"],
    movers: FINANCE,
  },
  {
    line: 535,
    entity: "payment_milestone",
    from: ["waived"],
    to: ["pending", "invoiced"],
    movers: FINANCE,
  },
  // Invoice
  {
    line: 540,
    entity: "invoice",
    from: ["draft"],
    to: ["issued"],
    movers: FINANCE,
  },
  {
    line: 541,
    entity: "invoice",
    from: ["draft", "issued"],
    to: ["cancelled"],
    movers: FINANCE,
  },
  {
    line: 542,
    entity: "invoice",
    from: ["issued"],
    to: ["partially_paid", "paid"],
    system: true,
  },
  {
    line: 543,
    entity: "invoice",
    from: ["partially_paid"],
    to: ["paid"],
    system: true,
  },
  {
    line: 544,
    entity: "invoice",
    from: ["paid"],
    to: ["partially_paid"],
    system: true,
  },
  {
    line: 545,
    entity: "invoice",
    from: ["partially_paid", "paid"],
    to: ["issued"],
    system: true,
  },
];
