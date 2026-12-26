/**
 * The status enumerations of the records permission-matrix §7 governs, copied from docs/data-model.md,
 * with the named sets §7's cells refer to ("any active", "any open state", "derived") and the record
 * kinds its parenthesised qualifiers name ("answered (question)"). A plain "any" is every status but
 * the machine's terminal ones. The generator expands §7 against these and stops on a status, set or
 * qualifier they do not define; canTransition() refuses a status outside them. Node runs the
 * generator on this file with type stripping: type imports only.
 */
import type { Actor } from "./matrix";
import type { PrincipalType } from "./roles";

/**
 * A principal that may be one of a record's people.
 *
 * @example
 * const requesters: readonly ActorPrincipal[] = ["client", "guest", "demo"];
 */
export type ActorPrincipal = Exclude<PrincipalType, "system">;

/**
 * One record's statuses as §7 moves them.
 *
 * @example
 * STATUS_MACHINES["incident"]?.sets["open state"]; // ["open", "assigned", "in_progress"]
 */
export interface StatusMachine {
  /** The §7 heading the machine's rows sit under; two machines may share one. */
  readonly heading: string;
  /** The `status` enumeration of the table (data-model.md). */
  readonly statuses: readonly string[];
  /** Named subsets, by the words after "any" or the whole cell ("derived"). */
  readonly sets: Readonly<Record<string, readonly string[]>>;
  /** A parenthesised qualifier → the record kind a row is limited to (`client_requests.request_type`). */
  readonly kinds: Readonly<Record<string, string>>;
  /** A From-cell prefix that selects this machine under a shared heading ("readiness:"). */
  readonly prefix: string | null;
  /**
   * Outcomes a plain "any" does not reach. The record leaves them only by a row that names them
   * ("closed → closure", SA only), so "any → on_hold" cannot reopen a closed wedding (AC-15.7).
   */
  readonly terminal: readonly string[];
  /**
   * Who each of the record's people §7 names may be ("The requester" of a client request is a
   * client, guest or demo principal, §6 line 374); the generator stops on a person not bound here.
   */
  readonly actors: Readonly<Partial<Record<Actor, readonly ActorPrincipal[]>>>;
}

const PLAIN = { sets: {}, kinds: {}, prefix: null, actors: {} } as const;

/**
 * The machines by entity, the `entity` canTransition() takes.
 *
 * @example
 * STATUS_MACHINES["wedding_project"]?.statuses.includes("on_hold"); // true
 */
export const STATUS_MACHINES: Readonly<Record<string, StatusMachine>> = {
  subscription: {
    ...PLAIN,
    heading: "Subscription",
    // §7 line 404: an expired or cancelled row is never reactivated; a new row starts.
    terminal: ["expired", "cancelled"],
    statuses: [
      "trial",
      "pending_payment",
      "active",
      "expiring",
      "expired",
      "suspended",
      "cancelled",
    ],
  },
  hotel_enquiry: {
    ...PLAIN,
    heading: "Hotel enquiry",
    // A confirmed enquiry is still closed with its outcome (§7 line 417).
    terminal: ["closed"],
    statuses: [
      "draft",
      "submitted",
      "awaiting_hotel",
      "response_received",
      "negotiating",
      "visit_scheduled",
      "proposal_received",
      "client_decision",
      "confirmed",
      "closed",
    ],
    // "Any active" is not defined in the document: submitted to the client's decision. A draft is
    // the client's until they submit it, and confirmed and closed are outcomes (fail closed).
    sets: {
      active: [
        "submitted",
        "awaiting_hotel",
        "response_received",
        "negotiating",
        "visit_scheduled",
        "proposal_received",
        "client_decision",
      ],
    },
  },
  wedding_project: {
    ...PLAIN,
    heading: "Wedding project",
    // §7 line 431: closed is left only for closure, by SA, audited.
    terminal: ["closed"],
    statuses: [
      "setup",
      "planning",
      "approvals",
      "pre_production",
      "ready",
      "live",
      "closure",
      "closed",
      "on_hold",
    ],
  },
  approval: {
    ...PLAIN,
    heading: "Approval",
    // An approved or rejected approval is still superseded by a new version (§7 line 438).
    terminal: ["superseded"],
    statuses: ["draft", "submitted", "revision_requested", "approved", "rejected", "superseded"],
    // §7 line 436, "The requester per §5.9": line 257 lists staff roles only; clients decide.
    actors: { requester: ["staff"] },
  },
  vendor_assignment: {
    ...PLAIN,
    heading: "Vendor assignment",
    terminal: ["completed", "cancelled", "declined"],
    statuses: [
      "option",
      "shortlisted",
      "selected",
      "contracted",
      "delivering",
      "completed",
      "cancelled",
      "declined",
    ],
  },
  // Accepted is not the end: the Project Manager sends back what turns out wrong until the vendor is finished (D-335).
  vendor_deliverable: {
    ...PLAIN,
    heading: "Vendor deliverable",
    terminal: [],
    statuses: ["pending", "in_progress", "delivered", "accepted", "rejected"],
  },
  function: {
    ...PLAIN,
    heading: "Function status and readiness",
    terminal: ["cancelled"],
    statuses: ["planned", "confirmed", "cancelled"],
  },
  function_readiness: {
    ...PLAIN,
    heading: "Function status and readiness",
    terminal: ["completed"],
    prefix: "readiness",
    statuses: ["not_started", "in_progress", "blocked", "ready", "live", "completed"],
    // The checklist derives these four, an item's authorised exception included (data-model.md
    // lines 1155 and 2152, AC-13.2); live and completed are set on the day (§7, AC-13.3).
    sets: { derived: ["not_started", "in_progress", "blocked", "ready"] },
  },
  incident: {
    ...PLAIN,
    heading: "Incident",
    terminal: ["closed"],
    statuses: ["open", "assigned", "in_progress", "escalated", "resolved", "closed"],
    sets: { "open state": ["open", "assigned", "in_progress"] },
    actors: { assignee: ["staff"] },
  },
  task: {
    ...PLAIN,
    heading: "Task",
    terminal: ["completed", "cancelled"],
    statuses: ["not_started", "in_progress", "blocked", "completed", "cancelled"],
    // §6 line 378 gives a client representative R on tasks only, so owners and creators are staff.
    actors: { owner: ["staff"], creator: ["staff"] },
  },
  room_allocation: {
    ...PLAIN,
    heading: "Room allocation",
    terminal: ["checked_out", "cancelled"],
    statuses: ["requested", "proposed", "confirmed", "checked_in", "checked_out", "cancelled"],
  },
  client_request: {
    ...PLAIN,
    heading: "Client request",
    terminal: ["rejected", "implemented", "closed", "withdrawn"],
    statuses: [
      "submitted",
      "under_review",
      "clarification_requested",
      "answered",
      "accepted",
      "rejected",
      "implemented",
      "closed",
      "withdrawn",
    ],
    kinds: {
      question: "question",
      "change request": "change_request",
      "support request": "support",
    },
    // §6 line 374: the representatives, a guest (support request) and the demo (routed to Sales)
    // create requests; "The assigned staff member" is staff.
    actors: { assignee: ["staff"], requester: ["client", "guest", "demo"] },
  },
  hotel_info_request: {
    ...PLAIN,
    heading: "Hotel information request",
    // D-188 §2: merged is left only by the reopen row (§7 line 524); rejected and revoked are final.
    // Expiry is worked out from expires_at, never a status. Keep in step with core hotelInfoRequestStatus.
    terminal: ["merged", "rejected", "revoked"],
    statuses: [
      "open",
      "submitted",
      "in_review",
      "changes_requested",
      "merged",
      "rejected",
      "revoked",
    ],
  },
  contract: {
    ...PLAIN,
    heading: "Contract",
    // One that ran its course, or was ended, is never taken up again: another is written.
    terminal: ["completed", "terminated"],
    statuses: ["draft", "sent", "signed", "active", "completed", "terminated"],
  },
  payment_milestone: {
    ...PLAIN,
    heading: "Payment milestone",
    // Nothing is final: money can be given back, and one that was let go can be taken up again.
    terminal: [],
    statuses: ["pending", "invoiced", "paid", "waived"],
  },
  invoice: {
    ...PLAIN,
    heading: "Invoice",
    terminal: ["cancelled"],
    statuses: ["draft", "issued", "partially_paid", "paid", "cancelled"],
  },
  // Its versions decide where a design stands; one that was put away can be brought back (D-336).
  design_item: {
    ...PLAIN,
    heading: "Design",
    terminal: [],
    statuses: ["briefing", "in_progress", "review", "approved", "archived"],
  },
  // What the family agreed to stands until they agree to a newer one.
  design_version: {
    ...PLAIN,
    heading: "Design version",
    terminal: ["superseded", "withdrawn"],
    statuses: [
      "draft",
      "shared",
      "revision_requested",
      "approved",
      "rejected",
      "superseded",
      "withdrawn",
    ],
  },
  // Its versions decide where an invitation stands too; sending it, and what follows, is Phase 3 (D-338).
  invitation: {
    ...PLAIN,
    heading: "Invitation",
    terminal: [],
    statuses: ["draft", "review", "approved", "closed"],
  },
  invitation_version: {
    ...PLAIN,
    heading: "Invitation version",
    terminal: ["superseded", "withdrawn"],
    statuses: [
      "draft",
      "shared",
      "revision_requested",
      "approved",
      "rejected",
      "superseded",
      "withdrawn",
    ],
  },
  // Where the batch it goes out in stands is worked out from its messages, never a status (D-372).
  invitation_recipient: {
    ...PLAIN,
    heading: "Message to a household",
    terminal: ["cancelled"],
    statuses: ["waiting", "sending", "by_hand", "sent", "delivered", "failed", "cancelled"],
  },
  // Whether it has run out is worked out from its last day, never a status (D-364).
  guest_link: {
    ...PLAIN,
    heading: "Guest link",
    terminal: ["stopped"],
    statuses: ["open", "stopped"],
  },
  guest_support_request: {
    ...PLAIN,
    heading: "Guest help request",
    terminal: ["closed"],
    statuses: ["open", "resolved", "closed"],
  },
  // Its versions decide where a menu stands too (D-378).
  menu: {
    ...PLAIN,
    heading: "Menu",
    terminal: [],
    statuses: ["draft", "review", "approved", "closed"],
  },
  menu_version: {
    ...PLAIN,
    heading: "Menu version",
    terminal: ["superseded", "withdrawn"],
    statuses: [
      "draft",
      "shared",
      "revision_requested",
      "approved",
      "rejected",
      "superseded",
      "withdrawn",
    ],
  },
  // That rooms went back is read from their numbers, never a status (D-382).
  room_block: {
    ...PLAIN,
    heading: "Room block",
    terminal: [],
    statuses: ["requested", "held", "contracted"],
  },
  // An item of a function's checklist (D-401); the closing list's items follow §5.15 instead.
  readiness_check: {
    ...PLAIN,
    heading: "Readiness check",
    terminal: [],
    statuses: ["pending", "blocked", "done", "not_applicable"],
  },
  // What lets a function go live with that check still open (D-402); "none" is a check nobody asked one for.
  check_exception: {
    ...PLAIN,
    heading: "Exception to a check",
    terminal: [],
    statuses: ["none", "asked", "allowed", "refused", "ended"],
  },
  artist_booking: {
    ...PLAIN,
    heading: "Artist booking",
    terminal: [],
    statuses: ["enquiry", "held", "confirmed", "performed", "cancelled"],
  },
  production_item: {
    ...PLAIN,
    heading: "Production item",
    terminal: [],
    statuses: ["planned", "ordered", "delivered", "installed", "tested", "struck"],
  },
};
