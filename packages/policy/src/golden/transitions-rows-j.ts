import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, from line 678 of docs/permission-matrix.md, written by hand from the document, line by line
 * (src/transitions-rows.golden.test.ts): the records of the wedding day and of closing a wedding (phase 4).
 */

const WHO_CHECK = ["PM (a)", "HL (a)", "CD (a)", "VC (a)", "RG (a)", "SA"] as const;
const WHO_LEAVES_OUT = ["PM (a)", "HL (a)", "SA"] as const;

/**
 * The rows of §7 phase 4 added, in the document's order.
 *
 * @example
 * TRANSITIONS_OF_THE_DAY.find((row) => row.line === 681)?.movers; // ["PM (a)", "HL (a)", "SA"]
 */
export const TRANSITIONS_OF_THE_DAY: readonly GoldenTransition[] = [
  // Readiness check
  {
    line: 678,
    entity: "readiness_check",
    from: ["pending", "blocked"],
    to: ["done"],
    movers: WHO_CHECK,
  },
  { line: 679, entity: "readiness_check", from: ["pending"], to: ["blocked"], movers: WHO_CHECK },
  {
    line: 680,
    entity: "readiness_check",
    from: ["blocked", "done"],
    to: ["pending"],
    movers: WHO_CHECK,
  },
  {
    line: 681,
    entity: "readiness_check",
    from: ["pending", "blocked", "done"],
    to: ["not_applicable"],
    movers: WHO_LEAVES_OUT,
  },
  {
    line: 682,
    entity: "readiness_check",
    from: ["not_applicable"],
    to: ["pending"],
    movers: WHO_LEAVES_OUT,
  },
];
