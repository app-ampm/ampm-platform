import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 645-662 of docs/permission-matrix.md, written by hand from the document, line by line
 * (src/transitions-rows.golden.test.ts): the menus of a wedding's functions, version by version (D-378). Only the
 * family's answer and its versions move a menu, which is the System's; whoever may share one shows it, takes it back,
 * and puts a menu away. The Vendor Coordinator writes menus and shows none.
 */

const SHARERS = ["PM (a)", "SA"] as const;

/**
 * The rows of §7 lines 645-662, in the document's order.
 *
 * @example
 * TRANSITIONS_645_TO_662.find((row) => row.line === 658)?.movers; // ["PM (a)", "SA"]
 */
export const TRANSITIONS_645_TO_662: readonly GoldenTransition[] = [
  // Menu
  { line: 645, entity: "menu", from: ["draft"], to: ["review"], system: true },
  { line: 646, entity: "menu", from: ["draft"], to: ["approved"], system: true },
  { line: 647, entity: "menu", from: ["review"], to: ["approved"], system: true },
  { line: 648, entity: "menu", from: ["review"], to: ["draft"], system: true },
  { line: 649, entity: "menu", from: ["approved"], to: ["draft", "review"], system: true },
  {
    line: 650,
    entity: "menu",
    from: ["draft", "review", "approved"],
    to: ["closed"],
    movers: SHARERS,
  },
  { line: 651, entity: "menu", from: ["closed"], to: ["draft", "approved"], movers: SHARERS },
  // Menu version
  { line: 658, entity: "menu_version", from: ["draft"], to: ["shared"], movers: SHARERS },
  { line: 659, entity: "menu_version", from: ["shared"], to: ["withdrawn"], movers: SHARERS },
  {
    line: 660,
    entity: "menu_version",
    from: ["shared"],
    to: ["approved", "revision_requested", "rejected"],
    system: true,
  },
  {
    line: 661,
    entity: "menu_version",
    from: ["shared", "revision_requested", "rejected"],
    to: ["superseded"],
    system: true,
  },
  { line: 662, entity: "menu_version", from: ["approved"], to: ["superseded"], system: true },
];
