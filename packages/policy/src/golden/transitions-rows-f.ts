import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 589-606 of docs/permission-matrix.md, written by hand from the document, line by
 * line (src/transitions-rows.golden.test.ts): what a wedding's guests will be sent, and its versions (D-338). Its
 * versions move an invitation, which is the System's; whoever may share one shows it, takes it back, and puts an
 * invitation away. Nobody sends one here.
 */

const STUDIO = ["CD (a)", "PM (a)", "SA"] as const;

/**
 * The rows of §7 lines 589-606, in the document's order.
 *
 * @example
 * TRANSITIONS_589_TO_606.find((row) => row.line === 602)?.movers; // ["CD (a)", "PM (a)", "SA"]
 */
export const TRANSITIONS_589_TO_606: readonly GoldenTransition[] = [
  // Invitation
  { line: 589, entity: "invitation", from: ["draft"], to: ["review"], system: true },
  { line: 590, entity: "invitation", from: ["draft"], to: ["approved"], system: true },
  { line: 591, entity: "invitation", from: ["review"], to: ["approved"], system: true },
  { line: 592, entity: "invitation", from: ["review"], to: ["draft"], system: true },
  { line: 593, entity: "invitation", from: ["approved"], to: ["draft", "review"], system: true },
  {
    line: 594,
    entity: "invitation",
    from: ["draft", "review", "approved"],
    to: ["closed"],
    movers: STUDIO,
  },
  { line: 595, entity: "invitation", from: ["closed"], to: ["draft", "approved"], movers: STUDIO },
  // Invitation version
  { line: 602, entity: "invitation_version", from: ["draft"], to: ["shared"], movers: STUDIO },
  { line: 603, entity: "invitation_version", from: ["shared"], to: ["withdrawn"], movers: STUDIO },
  {
    line: 604,
    entity: "invitation_version",
    from: ["shared"],
    to: ["approved", "revision_requested", "rejected"],
    system: true,
  },
  {
    line: 605,
    entity: "invitation_version",
    from: ["shared", "revision_requested", "rejected"],
    to: ["superseded"],
    system: true,
  },
  { line: 606, entity: "invitation_version", from: ["approved"], to: ["superseded"], system: true },
];
