import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 669-671 of docs/permission-matrix.md, written by hand from the document, line by line
 * (src/transitions-rows.golden.test.ts): the rooms a hotel holds for a wedding (D-382). A slip of the hand is put right in
 * the same way it was made, so each of the three may become any other.
 */

const HOLDERS = ["HT", "PM (a)", "SA"] as const;

/**
 * The rows of §7 lines 669-671, in the document's order.
 *
 * @example
 * TRANSITIONS_669_TO_671.find((row) => row.line === 669)?.movers; // ["HT", "PM (a)", "SA"]
 */
export const TRANSITIONS_669_TO_671: readonly GoldenTransition[] = [
  // Room block
  {
    line: 669,
    entity: "room_block",
    from: ["requested"],
    to: ["held", "contracted"],
    movers: HOLDERS,
  },
  {
    line: 670,
    entity: "room_block",
    from: ["held"],
    to: ["requested", "contracted"],
    movers: HOLDERS,
  },
  {
    line: 671,
    entity: "room_block",
    from: ["contracted"],
    to: ["requested", "held"],
    movers: HOLDERS,
  },
];
