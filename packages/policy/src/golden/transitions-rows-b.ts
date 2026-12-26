import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 443-507 of docs/permission-matrix.md, written by hand from the document,
 * line by line (src/transitions-rows.golden.test.ts). "any" is expanded here by hand: every status
 * but the machine's terminal ones and the target (AC-15.7: nothing leaves closed by "any"); "any
 * active", "any open state" and "derived" are the sets statuses.ts names after the document.
 */

const STAFF_ONLY = ["staff"] as const;

/**
 * The rows of §7 lines 443-507, in the document's order.
 *
 * @example
 * TRANSITIONS_434_TO_483.find((row) => row.line === 441)?.entity; // "vendor_assignment"
 */
export const TRANSITIONS_434_TO_483: readonly GoldenTransition[] = [
  // Vendor assignment
  {
    line: 443,
    entity: "vendor_assignment",
    from: ["option", "shortlisted"],
    to: ["shortlisted", "declined"],
    client: true,
    movers: ["VC", "PM (a)", "SA"],
  },
  {
    line: 444,
    entity: "vendor_assignment",
    from: ["option", "shortlisted"],
    to: ["selected"],
    client: true,
    movers: ["PM (a)", "SA"],
  },
  {
    line: 445,
    entity: "vendor_assignment",
    from: ["selected"],
    to: ["contracted"],
    system: true,
  },
  {
    line: 446,
    entity: "vendor_assignment",
    from: ["contracted"],
    to: ["delivering"],
    system: true,
  },
  {
    line: 447,
    entity: "vendor_assignment",
    from: ["contracted", "delivering"],
    to: ["selected"],
    system: true,
  },
  {
    line: 448,
    entity: "vendor_assignment",
    from: ["delivering"],
    to: ["completed"],
    movers: ["PM (a)"],
  },
  {
    line: 449,
    entity: "vendor_assignment",
    from: ["option", "shortlisted", "selected", "contracted", "delivering"],
    to: ["cancelled"],
    movers: ["PM (a)", "VC", "SA"],
  },
  // Vendor deliverable (D-335): Hospitality marks what arrived, and only the Project Manager accepts it.
  {
    line: 456,
    entity: "vendor_deliverable",
    from: ["pending", "rejected"],
    to: ["in_progress"],
    movers: ["VC", "PM (a)", "SA"],
  },
  {
    line: 457,
    entity: "vendor_deliverable",
    from: ["pending", "in_progress", "rejected"],
    to: ["delivered"],
    movers: ["VC", "PM (a)", "SA", "HL (a)"],
  },
  {
    line: 458,
    entity: "vendor_deliverable",
    from: ["delivered"],
    to: ["in_progress"],
    movers: ["VC", "PM (a)", "SA"],
  },
  {
    line: 459,
    entity: "vendor_deliverable",
    from: ["delivered"],
    to: ["accepted"],
    movers: ["PM (a)"],
  },
  {
    line: 460,
    entity: "vendor_deliverable",
    from: ["delivered", "accepted"],
    to: ["rejected"],
    movers: ["PM (a)"],
  },
  // Function status and readiness
  { line: 465, entity: "function", from: ["planned"], to: ["confirmed"], movers: ["PM (a)"] },
  {
    line: 466,
    entity: "function",
    from: ["planned", "confirmed"],
    to: ["cancelled"],
    movers: ["PM (a)", "SA"],
  },
  // "an exception needs SA" authorises the item's exception (§5.6 line 213); the System derives.
  {
    line: 467,
    entity: "function_readiness",
    from: ["not_started", "in_progress", "blocked", "ready"],
    to: ["not_started", "in_progress", "blocked", "ready"],
    system: true,
  },
  {
    line: 468,
    entity: "function_readiness",
    from: ["ready"],
    to: ["live"],
    movers: ["PM (a)", "HL (a)"],
  },
  {
    line: 469,
    entity: "function_readiness",
    from: ["live"],
    to: ["completed"],
    movers: ["PM (a)"],
  },
  // Incident
  {
    line: 474,
    entity: "incident",
    from: ["open", "in_progress", "escalated"],
    to: ["assigned"],
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  {
    line: 475,
    entity: "incident",
    from: ["assigned", "escalated"],
    to: ["in_progress"],
    actors: { assignee: STAFF_ONLY },
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  {
    line: 476,
    entity: "incident",
    from: ["open", "assigned", "in_progress"],
    to: ["escalated"],
    actors: { assignee: STAFF_ONLY },
    movers: ["PM (a)", "HL (a)", "SA"],
    system: true,
  },
  {
    line: 477,
    entity: "incident",
    from: ["open", "assigned", "in_progress", "escalated"],
    to: ["resolved"],
    actors: { assignee: STAFF_ONLY },
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  { line: 478, entity: "incident", from: ["resolved"], to: ["closed"], movers: ["PM (a)", "SA"] },
  {
    line: 479,
    entity: "incident",
    from: ["resolved", "closed"],
    to: ["assigned"],
    actors: { assignee: STAFF_ONLY },
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  {
    line: 480,
    entity: "incident",
    from: ["resolved", "closed"],
    to: ["open"],
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  // Task
  {
    line: 485,
    entity: "task",
    from: ["not_started", "in_progress"],
    to: ["in_progress", "blocked", "completed"],
    actors: { owner: STAFF_ONLY },
    movers: ["PM (a)", "SA"],
  },
  {
    line: 486,
    entity: "task",
    from: ["blocked", "completed"],
    to: ["in_progress", "completed"],
    actors: { owner: STAFF_ONLY },
    movers: ["PM (a)", "SA"],
  },
  {
    line: 487,
    entity: "task",
    from: ["not_started", "in_progress", "blocked"],
    to: ["cancelled"],
    actors: { creator: STAFF_ONLY },
    movers: ["PM (a)", "SA"],
  },
  // Room allocation
  {
    line: 492,
    entity: "room_allocation",
    from: ["requested", "confirmed"],
    to: ["proposed"],
    movers: ["HL (a)", "RG (a)", "PM (a)", "SA"],
  },
  {
    line: 493,
    entity: "room_allocation",
    from: ["proposed"],
    to: ["confirmed"],
    movers: ["HL (a)", "SA"],
  },
  {
    line: 494,
    entity: "room_allocation",
    from: ["confirmed"],
    to: ["checked_in"],
    movers: ["HL (a)", "SA"],
  },
  {
    line: 495,
    entity: "room_allocation",
    from: ["checked_in"],
    to: ["checked_out"],
    movers: ["HL (a)", "SA"],
  },
  {
    line: 496,
    entity: "room_allocation",
    from: ["requested", "proposed", "confirmed", "checked_in"],
    to: ["cancelled"],
    movers: ["HL (a)", "PM (a)", "SA"],
  },
  // Client request
  {
    line: 501,
    entity: "client_request",
    from: ["submitted"],
    to: ["under_review"],
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 502,
    entity: "client_request",
    from: ["under_review"],
    to: ["clarification_requested"],
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 503,
    entity: "client_request",
    from: ["under_review"],
    to: ["answered"],
    kind: "question",
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 504,
    entity: "client_request",
    from: ["under_review"],
    to: ["accepted", "rejected"],
    kind: "change_request",
    movers: ["PM (a)", "SA"],
  },
  {
    line: 505,
    entity: "client_request",
    from: ["accepted"],
    to: ["implemented"],
    movers: ["PM (a)"],
  },
  {
    line: 506,
    entity: "client_request",
    from: ["submitted", "under_review", "clarification_requested", "answered", "accepted"],
    to: ["withdrawn"],
    actors: { requester: ["client", "guest", "demo"] },
  },
  {
    line: 507,
    entity: "client_request",
    from: ["under_review"],
    to: ["answered"],
    kind: "support",
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 508,
    entity: "client_request",
    from: ["clarification_requested", "answered"],
    to: ["under_review"],
    client: true,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 509,
    entity: "client_request",
    from: ["answered", "rejected", "implemented"],
    to: ["closed"],
    movers: ["PM (a)", "SA"],
    actors: { assignee: STAFF_ONLY },
  },
];
