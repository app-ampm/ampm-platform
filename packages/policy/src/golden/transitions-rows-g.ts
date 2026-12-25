import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 613-621 of docs/permission-matrix.md, written by hand from the document, line by line
 * (src/transitions-rows.golden.test.ts): the links a wedding's guests reply from, and the guests who need the RSVP
 * team (D-364).
 */

/**
 * The rows of §7 lines 613-621, in the document's order.
 *
 * @example
 * TRANSITIONS_613_TO_621.find((row) => row.line === 613)?.system; // true
 */
export const TRANSITIONS_613_TO_621: readonly GoldenTransition[] = [
  // Guest link
  {
    line: 613,
    entity: "guest_link",
    from: ["open"],
    to: ["stopped"],
    movers: ["RG (a)", "PM (a)", "SA"],
    system: true,
  },
  // Guest help request
  {
    line: 620,
    entity: "guest_support_request",
    from: ["open"],
    to: ["resolved"],
    movers: ["RG (a)", "HL (a)", "PM (a)", "SA"],
  },
  {
    line: 621,
    entity: "guest_support_request",
    from: ["open", "resolved"],
    to: ["closed"],
    movers: ["RG (a)", "HL (a)", "PM (a)", "SA"],
  },
];
