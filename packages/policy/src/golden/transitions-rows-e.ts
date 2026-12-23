import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 564-582 of docs/permission-matrix.md, written by hand from the document, line by
 * line (src/transitions-rows.golden.test.ts): a wedding's designs and their versions (D-336). Its versions move a
 * design, which is the System's; whoever may share one shows it, takes it back, and puts a design away.
 */

const STUDIO = ["CD (a)", "PM (a)", "SA"] as const;

/**
 * The rows of §7 lines 564-582, in the document's order.
 *
 * @example
 * TRANSITIONS_564_TO_582.find((row) => row.line === 578)?.movers; // ["CD (a)", "PM (a)", "SA"]
 */
export const TRANSITIONS_564_TO_582: readonly GoldenTransition[] = [
  // Design
  { line: 564, entity: "design_item", from: ["briefing"], to: ["in_progress"], system: true },
  {
    line: 565,
    entity: "design_item",
    from: ["in_progress"],
    to: ["briefing", "approved"],
    system: true,
  },
  {
    line: 566,
    entity: "design_item",
    from: ["in_progress", "approved"],
    to: ["review"],
    system: true,
  },
  { line: 567, entity: "design_item", from: ["review"], to: ["approved"], system: true },
  { line: 568, entity: "design_item", from: ["review"], to: ["in_progress"], system: true },
  { line: 569, entity: "design_item", from: ["approved"], to: ["in_progress"], system: true },
  {
    line: 570,
    entity: "design_item",
    from: ["briefing", "in_progress", "review", "approved"],
    to: ["archived"],
    movers: STUDIO,
  },
  {
    line: 571,
    entity: "design_item",
    from: ["archived"],
    to: ["briefing", "in_progress", "approved"],
    movers: STUDIO,
  },
  // Design version
  { line: 578, entity: "design_version", from: ["draft"], to: ["shared"], movers: STUDIO },
  { line: 579, entity: "design_version", from: ["shared"], to: ["withdrawn"], movers: STUDIO },
  {
    line: 580,
    entity: "design_version",
    from: ["shared"],
    to: ["approved", "revision_requested", "rejected"],
    system: true,
  },
  {
    line: 581,
    entity: "design_version",
    from: ["shared", "revision_requested", "rejected"],
    to: ["superseded"],
    system: true,
  },
  { line: 582, entity: "design_version", from: ["approved"], to: ["superseded"], system: true },
];
