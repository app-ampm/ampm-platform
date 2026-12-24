import type { NotificationChannel } from "../schemas/notification";
import { WEDDINGS_FEATURE } from "../schemas/wedding-projects";

/** Who a topic is offered to: the client portal (clients and demo prospects), the team, or both. */
export type NotificationAudience = "client" | "staff";

/**
 * A group of notices a person turns on or off together, per channel (CP-39's "per event type"; the
 * staff Settings list). Each lists the event types it covers (`notifications.event_type`, the key the
 * per-user preference is stored under) and the channels a person may choose for it.
 */
export interface NotificationTopic {
  readonly key: string;
  readonly audiences: readonly NotificationAudience[];
  readonly label: string;
  readonly description: string;
  readonly eventTypes: readonly string[];
  readonly channels: readonly NotificationChannel[];
  /**
   * Locked on (W2 slice 2c, D-211): sent whatever the person's preferences say, and shown locked. A
   * stored preference never silences one, except its push, which is an extra (`isLockedOn`).
   */
  readonly mandatory: boolean;
  /** The `feature.flags` switch that must be on before the topic is offered to anyone (D-306). */
  readonly feature?: string | undefined;
}

/**
 * What a client may choose for a topic: in the app, by push on a phone they turned it on for (D-245), by
 * email, and by WhatsApp once opted in (U-10).
 */
const CLIENT_CHANNELS: readonly NotificationChannel[] = ["in_app", "push", "email", "whatsapp"];
/** What a team member may choose: in the app and by email. */
const STAFF_CHANNELS: readonly NotificationChannel[] = ["in_app", "email"];
/** The team's topics that are also pushed (D-245): what waits on a person, not reports or alerts. */
const STAFF_PUSHED_CHANNELS: readonly NotificationChannel[] = ["in_app", "push", "email"];

/**
 * Every topic, in the order the preferences screens list them (W2 slice 2c, D-211). An event type
 * belongs to one topic at most; one in none (a hotel contact's form link, an external recipient) has
 * no per-person preference.
 */
export const NOTIFICATION_TOPICS: readonly NotificationTopic[] = [
  {
    key: "account",
    audiences: ["client", "staff"],
    label: "Account and security",
    description:
      "Sign-in codes, invitations, password resets and changes, sign-ins from a new device, and your account paused or restored.",
    eventTypes: [
      "auth.client_otp",
      "auth.password_reset",
      "auth.password_changed",
      "auth.new_device",
      "auth.email_changed",
      "client.invited",
      "staff.invited",
      "client_account.suspended",
      "client_account.reinstated",
    ],
    channels: ["email", "sms"],
    mandatory: true,
  },
  {
    key: "plan",
    audiences: ["client"],
    label: "Your plan",
    description:
      "When your plan starts, is extended, is about to end, ends, is paused or is cancelled.",
    eventTypes: [
      "subscription.activated",
      "subscription.expiring",
      "subscription.expired",
      "subscription.suspended",
      "subscription.resumed",
      "subscription.cancelled",
      "subscription.extended",
    ],
    channels: ["in_app", "push", "email"],
    mandatory: true,
  },
  {
    key: "requests",
    audiences: ["client"],
    label: "Your enquiries",
    description:
      "Updates on the hotels you asked AMPM to check, with your visits and the steps to book one.",
    eventTypes: [
      "enquiry.status_changed",
      "enquiry.updated",
      "enquiry.confirmed",
      "enquiry.opened_for_you",
      "proposal.shared",
      "proposal.comment_from_ampm",
      "visit.proposed",
      "visit.confirmed",
      "visit.moved",
      "visit.cancelled",
      "visit.reminder",
      "booking.step_added",
      "booking.step_done",
      "booking.step_due_soon",
    ],
    channels: CLIENT_CHANNELS,
    mandatory: false,
  },
  {
    // Live chat's fallback (W4 slice 4c, D-222): an email when AMPM replies and no app of the account
    // is open, and a push beside it (D-245). In the app the conversation itself is the notice.
    key: "chat",
    audiences: ["client"],
    label: "Messages from AMPM",
    description: "When AMPM replies in chat while you are away from the app.",
    eventTypes: ["chat.message"],
    channels: ["push", "email"],
    mandatory: false,
  },
  {
    key: "agreements",
    audiences: ["client"],
    label: "Agreements",
    description: "An agreement from AMPM waiting for your acceptance.",
    eventTypes: ["agreement.sent"],
    channels: CLIENT_CHANNELS,
    mandatory: false,
  },
  {
    key: "wedding",
    audiences: ["client"],
    label: "Your wedding",
    description:
      "When AMPM needs your family’s answer, sends you vendors to choose from, shares a file or writes to you, when an invoice comes, is due or is paid, when your wedding opens in the app, and when its planning starts, goes on hold or starts again.",
    eventTypes: [
      "vendor.sent",
      "vendor.reminder",
      "vendor.message",
      "design.message",
      "file.shared",
      "request.question",
      "request.answered",
      "request.done",
      "request.message",
      "request.written_down",
      "approval.requested",
      "approval.reminder",
      "approval.asked_again",
      "approval.recorded",
      "approval.settled",
      "payment.invoice_sent",
      "payment.due_soon",
      "payment.late",
      "payment.received",
      "wedding.family_joined",
      "wedding.planning_started",
      "wedding.on_hold",
      "wedding.resumed",
    ],
    channels: CLIENT_CHANNELS,
    mandatory: false,
    feature: WEDDINGS_FEATURE,
  },
  {
    key: "enquiries",
    audiences: ["staff"],
    label: "Hotel enquiries",
    description: "New enquiries, assignments, and clients' decisions and comments on proposals.",
    eventTypes: [
      "enquiry.submitted",
      "enquiry.assigned",
      "enquiry.proposal_accepted",
      "enquiry.proposal_declined",
      "enquiry.proposal_revision_requested",
      "proposal.comment_from_client",
    ],
    channels: STAFF_PUSHED_CHANNELS,
    mandatory: false,
  },
  {
    key: "weddings",
    audiences: ["staff"],
    label: "Weddings",
    description:
      "When you join a wedding or are given one to run, when one of yours starts, goes on hold or resumes, when you ask a family for their answer or they give it on their budget, a vendor, a design or an invitation, when a design is yours to work on or a colleague leaves a note on one, when they write about a vendor or a design or send a file, when a vendor’s contract is signed, when a family pays a milestone or says it has, and when a family’s request is new, yours to answer or has something to read.",
    eventTypes: [
      "wedding.team_joined",
      "wedding.lead_given",
      "wedding.planning_started.team",
      "wedding.on_hold.team",
      "wedding.resumed.team",
      "wedding.approvals_started.team",
      "wedding.getting_ready.team",
      "approval.sent",
      "budget.answered",
      "vendor.answered",
      "vendor.written",
      "vendor.contract_signed",
      "design.given",
      "design.note",
      "design.answered",
      "design.written",
      "invitation.answered",
      "file.added",
      "payment.milestone_paid",
      "payment.said_paid",
      "request.sent",
      "request.replied",
      "request.withdrawn",
      "request.given",
      "request.note",
    ],
    channels: STAFF_PUSHED_CHANNELS,
    mandatory: false,
    feature: WEDDINGS_FEATURE,
  },
  {
    key: "tasks",
    audiences: ["staff"],
    label: "Tasks",
    description:
      "When you are given a task or one of yours can start, when one you gave out is stuck, and when someone writes on one.",
    eventTypes: ["task.given", "task.ready", "task.stuck", "task.comment"],
    channels: STAFF_PUSHED_CHANNELS,
    mandatory: false,
    feature: WEDDINGS_FEATURE,
  },
  {
    key: "leads",
    audiences: ["staff"],
    label: "Leads and demos",
    description:
      "Website enquiries, demo requests, access-help requests, follow-ups and questions from demos.",
    eventTypes: [
      "crm.enquiry_received",
      "crm.access_help_received",
      "crm.demo_requested",
      "crm.follow_up_due",
      "crm.demo_contact",
      "crm.hotel_assistance_demo",
    ],
    channels: STAFF_PUSHED_CHANNELS,
    mandatory: false,
  },
  {
    key: "client_plans",
    audiences: ["staff"],
    label: "Client plans",
    description:
      "Your clients' plans and accounts: started, ending, ended, paused, resumed or cancelled, and the agreements they accept.",
    eventTypes: [
      "subscription.activated.sales",
      "subscription.expiring.sales",
      "subscription.expired.sales",
      "subscription.suspended.sales",
      "subscription.resumed.sales",
      "subscription.cancelled.sales",
      "subscription.suspended.finance",
      "subscription.resumed.finance",
      "subscription.paid_after_cancel.finance",
      "client_account.suspended.sales",
      "client_account.reinstated.sales",
      "subscription.extended.sales",
      "agreement.accepted",
    ],
    channels: STAFF_CHANNELS,
    mandatory: false,
  },
  {
    key: "milestones",
    audiences: ["staff"],
    label: "Booking milestones",
    description: "Hotel booking payments past their due date.",
    eventTypes: ["consultancy.milestone_overdue"],
    channels: STAFF_CHANNELS,
    mandatory: false,
  },
  {
    key: "hotel_data",
    audiences: ["staff"],
    label: "Hotel data",
    description: "Stale rates, and hotel form submissions, corrections and withdrawals.",
    eventTypes: [
      "hotels.rates_stale",
      "system.hotel_form_submitted",
      "system.hotel_form_correction",
      "system.hotel_form_withdrawal",
      "system.hotel_form_digest",
    ],
    channels: STAFF_CHANNELS,
    mandatory: false,
  },
  {
    key: "system",
    audiences: ["staff"],
    label: "System alerts",
    description: "Disk space and SMS limits on AMPM's server.",
    eventTypes: ["system.disk_space", "system.hotel_form_sms_cap"],
    channels: STAFF_CHANNELS,
    mandatory: true,
  },
];

/**
 * The topics a principal's preferences list, in order: a client's or demo prospect's, or the team's. One
 * that belongs to a switched part of AMPM is listed only while `features` names it.
 *
 * @example
 * topicsFor("client").map((topic) => topic.key); // ["account", "plan", "requests", "agreements"]
 */
export function topicsFor(
  audience: NotificationAudience,
  features: readonly string[] = [],
): readonly NotificationTopic[] {
  return NOTIFICATION_TOPICS.filter(
    ({ audiences, feature }) =>
      audiences.includes(audience) && (feature === undefined || features.includes(feature)),
  );
}

/** The topic an event type belongs to, or undefined for one no person chooses (an external notice). */
export function topicOfEvent(eventType: string): NotificationTopic | undefined {
  return NOTIFICATION_TOPICS.find((topic) => topic.eventTypes.includes(eventType));
}

/**
 * Whether an event is locked on: sent whatever the recipient's preferences say.
 *
 * @example
 * isMandatoryEvent("subscription.expired"); // true
 */
export function isMandatoryEvent(eventType: string): boolean {
  return topicOfEvent(eventType)?.mandatory ?? false;
}

/**
 * Whether a topic's notices always go by a channel: a mandatory topic's do, except by push (D-245). A
 * push only repeats a notice that has already gone another way, so it is always the person's choice.
 *
 * @example
 * isLockedOn(topicOfEvent("subscription.expired"), "push"); // false
 */
export function isLockedOn(
  topic: NotificationTopic | undefined,
  channel: NotificationChannel,
): boolean {
  return channel !== "push" && (topic?.mandatory ?? false);
}

/**
 * The WhatsApp opt-in notice (U-10) a client agrees to, by version: the opt-in records the version it
 * was given with, and a new text takes a new version.
 */
export const WHATSAPP_CONSENT_NOTICE = {
  version: "wa-consent-2026-12-16",
  text:
    "AMPM may send you updates about your account, requests and wedding on WhatsApp, to the mobile " +
    "number on your account. Message and data rates may apply. You can turn this off at any time in " +
    "your notification preferences, and AMPM then uses email or the app instead.",
} as const;
