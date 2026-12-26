import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, from line 754 of docs/permission-matrix.md, written by hand from the document, line by line
 * (src/transitions-rows.golden.test.ts): what is left to settle once a wedding is over (phase 4).
 */

const WHO_KEEPS_IT = ["PM (a)", "HL (a)", "SA"] as const;

/**
 * The rows of §7 for closing a wedding, in the document's order.
 *
 * @example
 * TRANSITIONS_AFTERWARDS.find((row) => row.line === 759)?.to; // ["claimed"]
 */
export const TRANSITIONS_AFTERWARDS: readonly GoldenTransition[] = [
  // Lost property
  {
    line: 757,
    entity: "lost_and_found_item",
    from: ["logged"],
    to: ["claimed", "returned", "disposed"],
    movers: WHO_KEEPS_IT,
  },
  {
    line: 758,
    entity: "lost_and_found_item",
    from: ["claimed"],
    to: ["logged", "returned", "disposed"],
    movers: WHO_KEEPS_IT,
  },
  {
    line: 759,
    entity: "lost_and_found_item",
    from: ["returned"],
    to: ["claimed"],
    movers: WHO_KEEPS_IT,
  },
  {
    line: 760,
    entity: "lost_and_found_item",
    from: ["disposed"],
    to: ["logged"],
    movers: WHO_KEEPS_IT,
  },
  // Final account
  {
    line: 767,
    entity: "final_account",
    from: ["draft"],
    to: ["reconciled"],
    movers: ["PM (a)", "FA", "SA"],
  },
  {
    line: 768,
    entity: "final_account",
    from: ["reconciled"],
    to: ["approved"],
    movers: ["FA", "SA"],
  },
  {
    line: 769,
    entity: "final_account",
    from: ["reconciled"],
    to: ["draft"],
    movers: ["PM (a)", "FA", "SA"],
  },
  {
    line: 770,
    entity: "final_account",
    from: ["approved"],
    to: ["draft"],
    movers: ["FA", "SA"],
  },
  {
    line: 771,
    entity: "final_account",
    from: ["approved"],
    to: ["reconciled"],
    movers: ["PM (a)", "FA", "SA"],
  },
];
