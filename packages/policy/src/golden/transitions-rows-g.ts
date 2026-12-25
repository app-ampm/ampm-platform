import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 613-638 of docs/permission-matrix.md, written by hand from the document, line by line
 * (src/transitions-rows.golden.test.ts): an invitation's message to each household (D-372), the links a wedding's
 * guests reply from, and the guests who need the RSVP team (D-364).
 */

/**
 * The rows of §7 lines 613-638, in the document's order.
 *
 * @example
 * TRANSITIONS_613_TO_638.find((row) => row.line === 630)?.system; // true
 */
export const TRANSITIONS_613_TO_638: readonly GoldenTransition[] = [
  // Message to a household
  {
    line: 613,
    entity: "invitation_recipient",
    from: ["waiting"],
    to: ["sending", "by_hand"],
    movers: [],
    system: true,
  },
  {
    line: 614,
    entity: "invitation_recipient",
    from: ["waiting"],
    to: ["cancelled"],
    movers: ["RG (a)", "SA"],
    system: true,
  },
  {
    line: 615,
    entity: "invitation_recipient",
    from: ["waiting"],
    to: ["failed"],
    movers: [],
    system: true,
  },
  {
    line: 616,
    entity: "invitation_recipient",
    from: ["by_hand"],
    to: ["cancelled"],
    movers: ["RG (a)", "SA"],
  },
  {
    line: 617,
    entity: "invitation_recipient",
    from: ["sending"],
    to: ["sent", "failed", "cancelled"],
    movers: [],
    system: true,
  },
  {
    line: 618,
    entity: "invitation_recipient",
    from: ["sending"],
    to: ["waiting"],
    movers: [],
    system: true,
  },
  {
    line: 619,
    entity: "invitation_recipient",
    from: ["sent"],
    to: ["delivered", "failed"],
    movers: [],
    system: true,
  },
  {
    line: 620,
    entity: "invitation_recipient",
    from: ["delivered"],
    to: ["failed"],
    movers: [],
    system: true,
  },
  {
    line: 621,
    entity: "invitation_recipient",
    from: ["by_hand"],
    to: ["sent", "failed"],
    movers: ["RG (a)", "SA"],
  },
  {
    line: 622,
    entity: "invitation_recipient",
    from: ["sent", "failed"],
    to: ["by_hand"],
    movers: ["RG (a)", "SA"],
  },
  {
    line: 623,
    entity: "invitation_recipient",
    from: ["failed"],
    to: ["waiting"],
    movers: ["RG (a)", "SA"],
  },
  // Guest link
  {
    line: 630,
    entity: "guest_link",
    from: ["open"],
    to: ["stopped"],
    movers: ["RG (a)", "PM (a)", "SA"],
    system: true,
  },
  // Guest help request
  {
    line: 637,
    entity: "guest_support_request",
    from: ["open"],
    to: ["resolved"],
    movers: ["RG (a)", "HL (a)", "PM (a)", "SA"],
  },
  {
    line: 638,
    entity: "guest_support_request",
    from: ["open", "resolved"],
    to: ["closed"],
    movers: ["RG (a)", "HL (a)", "PM (a)", "SA"],
  },
];
