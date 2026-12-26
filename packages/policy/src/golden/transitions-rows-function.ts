import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, the statuses and the readiness of a function (docs/permission-matrix.md), written by hand from the
 * document, line by line (src/transitions-rows.golden.test.ts).
 */

/**
 * The rows of a function, in the document's order.
 *
 * @example
 * TRANSITIONS_OF_A_FUNCTION.find(({ to }) => to.includes("completed"))?.movers; // ["PM (a)", "SA"]
 */
export const TRANSITIONS_OF_A_FUNCTION: readonly GoldenTransition[] = [
  // Function status and readiness
  { line: 468, entity: "function", from: ["planned"], to: ["confirmed"], movers: ["PM (a)"] },
  {
    line: 469,
    entity: "function",
    from: ["planned", "confirmed"],
    to: ["cancelled"],
    movers: ["PM (a)", "SA"],
  },
  // "an exception needs SA" authorises the item's exception (§5.6 line 213); the System derives.
  {
    line: 470,
    entity: "function_readiness",
    from: ["not_started", "in_progress", "blocked", "ready"],
    to: ["not_started", "in_progress", "blocked", "ready"],
    system: true,
  },
  {
    line: 471,
    entity: "function_readiness",
    from: ["ready"],
    to: ["live"],
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  {
    line: 472,
    entity: "function_readiness",
    from: ["live"],
    to: ["completed"],
    movers: ["PM (a)", "SA"],
  },
  {
    line: 473,
    entity: "function_readiness",
    from: ["live"],
    to: ["ready"],
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  {
    line: 474,
    entity: "function_readiness",
    from: ["completed"],
    to: ["live"],
    movers: ["PM (a)", "SA"],
  },
];
