import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 596-613 of docs/permission-matrix.md, written by hand from the document, line by
 * line (src/transitions-rows.golden.test.ts): what a wedding's guests will be sent, and its versions (D-338). Its
 * versions move an invitation, which is the System's; whoever may share one shows it, takes it back, and puts an
 * invitation away. Nobody sends one here.
 */

const STUDIO = ["CD (a)", "PM (a)", "SA"] as const;

/**
 * The rows of §7 lines 596-613, in the document's order.
 *
 * @example
 * TRANSITIONS_589_TO_606.find((row) => row.line === 604)?.movers; // ["CD (a)", "PM (a)", "SA"]
 */
export const TRANSITIONS_589_TO_606: readonly GoldenTransition[] = [
  // Invitation
  { line: 596, entity: "invitation", from: ["draft"], to: ["review"], system: true },
  { line: 597, entity: "invitation", from: ["draft"], to: ["approved"], system: true },
  { line: 598, entity: "invitation", from: ["review"], to: ["approved"], system: true },
  { line: 599, entity: "invitation", from: ["review"], to: ["draft"], system: true },
  { line: 600, entity: "invitation", from: ["approved"], to: ["draft", "review"], system: true },
  {
    line: 601,
    entity: "invitation",
    from: ["draft", "review", "approved"],
    to: ["closed"],
    movers: STUDIO,
  },
  { line: 602, entity: "invitation", from: ["closed"], to: ["draft", "approved"], movers: STUDIO },
  // Invitation version
  { line: 609, entity: "invitation_version", from: ["draft"], to: ["shared"], movers: STUDIO },
  { line: 610, entity: "invitation_version", from: ["shared"], to: ["withdrawn"], movers: STUDIO },
  {
    line: 611,
    entity: "invitation_version",
    from: ["shared"],
    to: ["approved", "revision_requested", "rejected"],
    system: true,
  },
  {
    line: 612,
    entity: "invitation_version",
    from: ["shared", "revision_requested", "rejected"],
    to: ["superseded"],
    system: true,
  },
  { line: 613, entity: "invitation_version", from: ["approved"], to: ["superseded"], system: true },
];
