import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 399-442 of docs/permission-matrix.md, written by hand from the document,
 * line by line (src/transitions-rows.golden.test.ts). "any" is expanded here by hand: every status
 * but the machine's terminal ones and the target (AC-15.7: nothing leaves closed by "any"); "any
 * active", "any open state" and "derived" are the sets statuses.ts names after the document.
 */

const STAFF_ONLY = ["staff"] as const;

/**
 * The rows of §7 lines 399-442, in the document's order.
 *
 * @example
 * TRANSITIONS_389_TO_429.find((row) => row.line === 396)?.entity; // "subscription"
 */
export const TRANSITIONS_389_TO_429: readonly GoldenTransition[] = [
  // Subscription
  {
    line: 399,
    entity: "subscription",
    from: ["pending_payment", "trial"],
    to: ["active"],
    system: true,
    movers: ["FA", "SM", "SA"],
  },
  { line: 400, entity: "subscription", from: ["active"], to: ["expiring"], system: true },
  { line: 401, entity: "subscription", from: ["expiring"], to: ["expired"], system: true },
  {
    line: 402,
    entity: "subscription",
    from: ["active", "expiring"],
    to: ["suspended"],
    movers: ["SA", "FA"],
  },
  {
    line: 403,
    entity: "subscription",
    from: ["suspended", "expiring"],
    to: ["active"],
    // "SA alone from expiring" (D-216): the extension's own rule, canExtendSubscription, keeps it SA's.
    movers: ["SA", "FA"],
  },
  {
    line: 404,
    entity: "subscription",
    from: ["trial", "pending_payment", "active", "expiring", "suspended"],
    to: ["cancelled"],
    // The System cancels a pending_payment row left unpaid (D-214); the job only ever asks for that.
    system: true,
    movers: ["SA", "SM"],
  },
  // "New subscription row; the old one is never reactivated": nobody.
  { line: 405, entity: "subscription", from: ["expired", "cancelled"], to: ["active"] },
  // Hotel enquiry
  {
    line: 410,
    entity: "hotel_enquiry",
    from: ["draft"],
    to: ["submitted"],
    client: true,
    movers: ["SM", "HT"],
  },
  {
    line: 411,
    entity: "hotel_enquiry",
    from: ["submitted"],
    to: ["awaiting_hotel"],
    movers: ["HT"],
  },
  {
    line: 412,
    entity: "hotel_enquiry",
    from: ["awaiting_hotel"],
    to: ["response_received"],
    movers: ["HT"],
  },
  {
    line: 413,
    entity: "hotel_enquiry",
    from: ["response_received"],
    to: ["negotiating"],
    movers: ["HT"],
  },
  {
    line: 414,
    entity: "hotel_enquiry",
    from: ["negotiating", "response_received"],
    to: ["visit_scheduled"],
    movers: ["HT", "PM (a)"],
  },
  {
    line: 415,
    entity: "hotel_enquiry",
    from: [
      "submitted",
      "awaiting_hotel",
      "response_received",
      "negotiating",
      "visit_scheduled",
      "client_decision",
    ],
    to: ["proposal_received"],
    movers: ["HT"],
  },
  {
    line: 416,
    entity: "hotel_enquiry",
    from: ["proposal_received"],
    to: ["client_decision"],
    movers: ["HT", "PM (a)"],
  },
  {
    line: 417,
    entity: "hotel_enquiry",
    from: ["client_decision"],
    to: ["confirmed"],
    movers: ["HT", "SA"],
  },
  {
    line: 418,
    entity: "hotel_enquiry",
    from: [
      "draft",
      "submitted",
      "awaiting_hotel",
      "response_received",
      "negotiating",
      "visit_scheduled",
      "proposal_received",
      "client_decision",
      "confirmed",
    ],
    to: ["closed"],
    movers: ["HT", "SA", "PM (a)"],
    // D-229: the client withdraws while the enquiry is active; the service holds them to that.
    client: true,
  },
  // Wedding project
  {
    line: 423,
    entity: "wedding_project",
    from: ["setup"],
    to: ["planning"],
    movers: ["PM (a)", "SA"],
  },
  {
    line: 424,
    entity: "wedding_project",
    from: ["planning"],
    to: ["approvals"],
    movers: ["PM (a)"],
  },
  {
    line: 425,
    entity: "wedding_project",
    from: ["approvals"],
    to: ["pre_production"],
    movers: ["PM (a)"],
  },
  {
    line: 426,
    entity: "wedding_project",
    from: ["pre_production"],
    to: ["ready"],
    movers: ["PM (a)", "SA"],
  },
  { line: 427, entity: "wedding_project", from: ["ready"], to: ["live"], movers: ["PM (a)", "SA"] },
  // With the first function that goes live (D-419).
  {
    line: 428,
    entity: "wedding_project",
    from: ["pre_production", "ready"],
    to: ["live"],
    system: true,
  },
  {
    line: 429,
    entity: "wedding_project",
    from: ["ready"],
    to: ["pre_production"],
    movers: ["PM (a)", "SA"],
  },
  { line: 430, entity: "wedding_project", from: ["live"], to: ["ready"], movers: ["PM (a)", "SA"] },
  {
    line: 431,
    entity: "wedding_project",
    from: ["live"],
    to: ["closure"],
    movers: ["PM (a)", "SA"],
  },
  {
    line: 432,
    entity: "wedding_project",
    from: ["closure"],
    to: ["closed"],
    movers: ["PM (a)", "SA"],
  },
  {
    line: 433,
    entity: "wedding_project",
    from: ["setup", "planning", "approvals", "pre_production", "ready", "live", "closure"],
    to: ["on_hold"],
    movers: ["PM (a)", "SA"],
  },
  {
    line: 434,
    entity: "wedding_project",
    from: ["on_hold"],
    to: "previous",
    movers: ["PM (a)", "SA"],
  },
  { line: 435, entity: "wedding_project", from: ["closed"], to: ["closure"], movers: ["SA"] },
  // Approval
  {
    line: 440,
    entity: "approval",
    from: ["draft"],
    to: ["submitted"],
    actors: { requester: STAFF_ONLY },
  },
  {
    line: 441,
    entity: "approval",
    from: ["submitted"],
    to: ["approved", "revision_requested", "rejected"],
    client: true,
    movers: ["PM (a)", "SA"],
  },
  {
    line: 442,
    entity: "approval",
    from: ["draft", "submitted", "revision_requested", "approved", "rejected"],
    to: ["superseded"],
    system: true,
  },
];
