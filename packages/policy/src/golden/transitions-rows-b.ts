import { TRANSITIONS_OF_A_FUNCTION } from "./transitions-rows-function";
import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 447-515 of docs/permission-matrix.md, written by hand from the document,
 * line by line (src/transitions-rows.golden.test.ts). "any" is expanded here by hand: every status
 * but the machine's terminal ones and the target (AC-15.7: nothing leaves closed by "any"); "any
 * active", "any open state" and "derived" are the sets statuses.ts names after the document.
 */

const STAFF_ONLY = ["staff"] as const;

/**
 * The rows of §7 lines 447-515, in the document's order.
 *
 * @example
 * TRANSITIONS_434_TO_483.find((row) => row.line === 441)?.entity; // "vendor_assignment"
 */
export const TRANSITIONS_434_TO_483: readonly GoldenTransition[] = [
  // Vendor assignment
  {
    line: 447,
    entity: "vendor_assignment",
    from: ["option", "shortlisted"],
    to: ["shortlisted", "declined"],
    client: true,
    movers: ["VC", "PM (a)", "SA"],
  },
  {
    line: 448,
    entity: "vendor_assignment",
    from: ["option", "shortlisted"],
    to: ["selected"],
    client: true,
    movers: ["PM (a)", "SA"],
  },
  {
    line: 449,
    entity: "vendor_assignment",
    from: ["selected"],
    to: ["contracted"],
    system: true,
  },
  {
    line: 450,
    entity: "vendor_assignment",
    from: ["contracted"],
    to: ["delivering"],
    system: true,
  },
  {
    line: 451,
    entity: "vendor_assignment",
    from: ["contracted", "delivering"],
    to: ["selected"],
    system: true,
  },
  {
    line: 452,
    entity: "vendor_assignment",
    from: ["delivering"],
    to: ["completed"],
    movers: ["PM (a)"],
  },
  {
    line: 453,
    entity: "vendor_assignment",
    from: ["option", "shortlisted", "selected", "contracted", "delivering"],
    to: ["cancelled"],
    movers: ["PM (a)", "VC", "SA"],
  },
  // Vendor deliverable (D-335): Hospitality marks what arrived, and only the Project Manager accepts it.
  {
    line: 460,
    entity: "vendor_deliverable",
    from: ["pending", "rejected"],
    to: ["in_progress"],
    movers: ["VC", "PM (a)", "SA"],
  },
  {
    line: 461,
    entity: "vendor_deliverable",
    from: ["pending", "in_progress", "rejected"],
    to: ["delivered"],
    movers: ["VC", "PM (a)", "SA", "HL (a)"],
  },
  {
    line: 462,
    entity: "vendor_deliverable",
    from: ["delivered"],
    to: ["in_progress"],
    movers: ["VC", "PM (a)", "SA"],
  },
  {
    line: 463,
    entity: "vendor_deliverable",
    from: ["delivered"],
    to: ["accepted"],
    movers: ["PM (a)"],
  },
  {
    line: 464,
    entity: "vendor_deliverable",
    from: ["delivered", "accepted"],
    to: ["rejected"],
    movers: ["PM (a)"],
  },
  ...TRANSITIONS_OF_A_FUNCTION,
  // Incident
  {
    line: 480,
    entity: "incident",
    from: ["open", "in_progress", "escalated"],
    to: ["assigned"],
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  {
    line: 481,
    entity: "incident",
    from: ["assigned", "escalated"],
    to: ["in_progress"],
    actors: { assignee: STAFF_ONLY },
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  {
    line: 482,
    entity: "incident",
    from: ["open", "assigned", "in_progress"],
    to: ["escalated"],
    actors: { assignee: STAFF_ONLY },
    movers: ["PM (a)", "HL (a)", "SA"],
    system: true,
  },
  {
    line: 483,
    entity: "incident",
    from: ["open", "assigned", "in_progress", "escalated"],
    to: ["resolved"],
    actors: { assignee: STAFF_ONLY },
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  { line: 484, entity: "incident", from: ["resolved"], to: ["closed"], movers: ["PM (a)", "SA"] },
  {
    line: 485,
    entity: "incident",
    from: ["resolved", "closed"],
    to: ["assigned"],
    actors: { assignee: STAFF_ONLY },
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  {
    line: 486,
    entity: "incident",
    from: ["resolved", "closed"],
    to: ["open"],
    movers: ["PM (a)", "HL (a)", "SA"],
  },
  // Task
  {
    line: 491,
    entity: "task",
    from: ["not_started", "in_progress"],
    to: ["in_progress", "blocked", "completed"],
    actors: { owner: STAFF_ONLY },
    movers: ["PM (a)", "SA"],
  },
  {
    line: 492,
    entity: "task",
    from: ["blocked", "completed"],
    to: ["in_progress", "completed"],
    actors: { owner: STAFF_ONLY },
    movers: ["PM (a)", "SA"],
  },
  {
    line: 493,
    entity: "task",
    from: ["not_started", "in_progress", "blocked"],
    to: ["cancelled"],
    actors: { creator: STAFF_ONLY },
    movers: ["PM (a)", "SA"],
  },
  // Room allocation
  {
    line: 498,
    entity: "room_allocation",
    from: ["requested", "confirmed"],
    to: ["proposed"],
    movers: ["HL (a)", "RG (a)", "PM (a)", "SA"],
  },
  {
    line: 499,
    entity: "room_allocation",
    from: ["proposed"],
    to: ["confirmed"],
    movers: ["HL (a)", "SA"],
  },
  {
    line: 500,
    entity: "room_allocation",
    from: ["confirmed"],
    to: ["checked_in"],
    movers: ["HL (a)", "SA"],
  },
  {
    line: 501,
    entity: "room_allocation",
    from: ["checked_in"],
    to: ["checked_out"],
    movers: ["HL (a)", "SA"],
  },
  {
    line: 502,
    entity: "room_allocation",
    from: ["checked_in"],
    to: ["confirmed"],
    movers: ["HL (a)", "SA"],
  },
  {
    line: 503,
    entity: "room_allocation",
    from: ["checked_out"],
    to: ["checked_in"],
    movers: ["HL (a)", "SA"],
  },
  {
    line: 504,
    entity: "room_allocation",
    from: ["requested", "proposed", "confirmed", "checked_in"],
    to: ["cancelled"],
    movers: ["HL (a)", "PM (a)", "SA"],
  },
  // Client request
  {
    line: 509,
    entity: "client_request",
    from: ["submitted"],
    to: ["under_review"],
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 510,
    entity: "client_request",
    from: ["under_review"],
    to: ["clarification_requested"],
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 511,
    entity: "client_request",
    from: ["under_review"],
    to: ["answered"],
    kind: "question",
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 512,
    entity: "client_request",
    from: ["under_review"],
    to: ["accepted", "rejected"],
    kind: "change_request",
    movers: ["PM (a)", "SA"],
  },
  {
    line: 513,
    entity: "client_request",
    from: ["accepted"],
    to: ["implemented"],
    movers: ["PM (a)"],
  },
  {
    line: 514,
    entity: "client_request",
    from: ["submitted", "under_review", "clarification_requested", "answered", "accepted"],
    to: ["withdrawn"],
    actors: { requester: ["client", "guest", "demo"] },
  },
  {
    line: 515,
    entity: "client_request",
    from: ["under_review"],
    to: ["answered"],
    kind: "support",
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 516,
    entity: "client_request",
    from: ["clarification_requested", "answered"],
    to: ["under_review"],
    client: true,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 517,
    entity: "client_request",
    from: ["answered", "rejected", "implemented"],
    to: ["closed"],
    movers: ["PM (a)", "SA"],
    actors: { assignee: STAFF_ONLY },
  },
];
