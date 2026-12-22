import type { NotificationTemplate } from "./notification-templates";
import { PUSH_ONLY_TEMPLATES } from "./push-templates";

/** What a staff notice is about, which decides the screen it opens. */
export type StaffNoticeSubject =
  | "enquiry"
  | "enquiries"
  | "wedding"
  | "lead"
  | "account"
  | "finance"
  | "rates"
  | "forms"
  | "nothing";

/**
 * How a staff notice also goes by email: `beside` the in-app notice with these same words, `own` when its
 * sender queues an email of its own with more in it, or `none` for one that is read in the app alone.
 */
type StaffNoticeEmail = "beside" | "own" | "none";

export interface StaffNotice {
  readonly title: string;
  readonly body: string;
  readonly subject: StaffNoticeSubject;
  readonly email: StaffNoticeEmail;
}

const say = (
  title: string,
  body: string,
  subject: StaffNoticeSubject,
  email: StaffNoticeEmail,
): StaffNotice => ({ title, body, subject, email });

/**
 * Every notice the team is sent, by template key: the words the app shows (D-250) and the email beside it
 * says (D-253). They name no client, hotel or amount, which are read in the app after sign-in.
 */
export const STAFF_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "enquiry.submitted": say(
    "New hotel enquiry",
    "A client sent one. Open it to start.",
    "enquiry",
    "beside",
  ),
  "enquiry.assigned": say(
    "A hotel enquiry was assigned to you",
    "Open it to see what is needed.",
    "enquiry",
    "beside",
  ),
  "enquiry.proposal_accepted": say(
    "A client accepted a proposal",
    "Record the booking milestones, then confirm the enquiry.",
    "enquiry",
    "beside",
  ),
  "enquiry.proposal_declined": say(
    "A client declined a proposal",
    "Open the enquiry to see where it stands.",
    "enquiry",
    "beside",
  ),
  "enquiry.proposal_revision_requested": say(
    "A client asked for changes to a proposal",
    "Open the enquiry to see what they asked.",
    "enquiry",
    "beside",
  ),
  "proposal.comment_from_client": say(
    "A client commented on a proposal",
    "Open the enquiry to read it and reply.",
    "enquiry",
    "beside",
  ),
  "wedding.team_joined": say(
    "You’re on a wedding’s team",
    "Open it to see where it stands.",
    "wedding",
    "beside",
  ),
  "wedding.lead_given": say(
    "A wedding is yours to run",
    "Open it to see what is still to settle.",
    "wedding",
    "beside",
  ),
  "wedding.planning_started.team": say(
    "Planning has started on one of your weddings",
    "Open it to see where it stands.",
    "wedding",
    "beside",
  ),
  "wedding.on_hold.team": say(
    "One of your weddings is on hold",
    "Open it to see the reason.",
    "wedding",
    "beside",
  ),
  "wedding.resumed.team": say(
    "One of your weddings is under way again",
    "Open it to pick up where you left it.",
    "wedding",
    "beside",
  ),
  "approval.sent": say(
    "A family was asked for their answer",
    "You’ll hear as soon as they give it.",
    "enquiry",
    "none",
  ),
  "crm.enquiry_received": say(
    "New website enquiry",
    "Open the lead to follow it up.",
    "lead",
    "beside",
  ),
  "crm.access_help_received": say(
    "Someone needs help signing in",
    "Open the lead to help them.",
    "lead",
    "beside",
  ),
  "crm.demo_requested": say("New demo request", "Open the lead to set it up.", "lead", "beside"),
  "crm.follow_up_due": say("A follow-up is due", "Open the lead to see it.", "lead", "beside"),
  "crm.demo_contact": say(
    "A demo prospect wants to talk",
    "Open the lead to see what they asked.",
    "lead",
    "own",
  ),
  "crm.hotel_assistance_demo": say(
    "A demo prospect asked for hotel help",
    "Open the lead to see what they asked for.",
    "lead",
    "beside",
  ),
  "subscription.activated.sales": say(
    "Your client's plan is active",
    "Their payment is in. Open the client to see the plan.",
    "account",
    "beside",
  ),
  "subscription.expiring.sales": say(
    "Your client's plan ends soon",
    "Open the client to talk about renewing.",
    "account",
    "beside",
  ),
  "subscription.expired.sales": say(
    "Your client's plan has ended",
    "Open the client to talk about renewing.",
    "account",
    "beside",
  ),
  "subscription.suspended.sales": say(
    "Your client's plan is paused",
    "Open the client to see the reason.",
    "account",
    "beside",
  ),
  "subscription.resumed.sales": say(
    "Your client's plan is active again",
    "Open the client to see the plan.",
    "account",
    "beside",
  ),
  "subscription.cancelled.sales": say(
    "Your client's plan was cancelled",
    "Open the client to see the plan.",
    "account",
    "beside",
  ),
  "subscription.extended.sales": say(
    "Your client's plan was extended",
    "Open the client to see the new end date.",
    "account",
    "beside",
  ),
  "agreement.accepted": say(
    "A client accepted an agreement",
    "Open the client to activate it.",
    "account",
    "beside",
  ),
  "client_account.suspended.sales": say(
    "Your client's account is paused",
    "Open the client to see the reason.",
    "account",
    "beside",
  ),
  "client_account.reinstated.sales": say(
    "Your client's account is open again",
    "They can sign in again.",
    "account",
    "beside",
  ),
  "subscription.suspended.finance": say(
    "A client's plan was paused",
    "The plans report shows it.",
    "finance",
    "beside",
  ),
  "subscription.resumed.finance": say(
    "A client's plan is active again",
    "The plans report shows it.",
    "finance",
    "beside",
  ),
  "subscription.paid_after_cancel.finance": say(
    "A payment came in for a cancelled plan",
    "Decide whether to refund it or start a new plan.",
    "finance",
    "beside",
  ),
  "consultancy.milestone_overdue": say(
    "A booking milestone is overdue",
    "Open the enquiries to follow it up with the client.",
    "enquiries",
    "beside",
  ),
  "hotels.rates_stale": say(
    "Some hotel rates are out of date",
    "Open the verification queue to check them.",
    "rates",
    "beside",
  ),
  "system.hotel_form_submitted": say(
    "A hotel sent its information form",
    "Open the form to review it.",
    "forms",
    "own",
  ),
  "system.hotel_form_correction": say(
    "A hotel asked for a correction",
    "Open the form to see it.",
    "forms",
    "own",
  ),
  "system.hotel_form_withdrawal": say(
    "Someone at a hotel took back their consent",
    "They may also have asked to be removed. Open the form to see which hotel, and who.",
    "forms",
    "none",
  ),
  "system.hotel_form_digest": say(
    "Hotel form summary",
    "Open the form requests to see what is waiting.",
    "forms",
    "own",
  ),
  "system.disk_low": say(
    "AMPM's server is running low on space",
    "Free some disk space soon.",
    "nothing",
    "own",
  ),
  "system.disk_critical": say(
    "AMPM's server is almost out of space",
    "New hotel form uploads are refused until space is freed.",
    "nothing",
    "own",
  ),
  "system.disk_recovered": say(
    "AMPM's server has space again",
    "Nothing more to do.",
    "nothing",
    "none",
  ),
  "system.hotel_form_sms_cap": say(
    "The hotel form's SMS limit was reached",
    "No more form codes go by SMS until the limit resets.",
    "nothing",
    "beside",
  ),
};

/** The app's path for what a notice is about; one about nothing with a screen opens the inbox itself. */
const PATHS: Readonly<Record<StaffNoticeSubject, (id: string | null) => string>> = {
  enquiry: (id) => (id ? `/enquiries/${id}` : "/enquiries"),
  enquiries: () => "/enquiries",
  wedding: (id) => (id ? `/weddings/${id}` : "/weddings"),
  lead: (id) => (id ? `/leads/${id}` : "/leads"),
  account: (id) => (id ? `/leads/accounts/${id}` : "/leads/accounts"),
  finance: () => "/finance",
  rates: () => "/hotels-admin/verifications",
  forms: (id) => (id ? `/hotels-admin/requests/${id}` : "/hotels-admin/requests"),
  nothing: () => "/account/notifications",
};

function emailOf({ title, body }: StaffNotice): NonNullable<NotificationTemplate["email"]> {
  const more = "You can choose which emails you get under Notifications, Preferences.";
  return {
    subject: title,
    html: `<p>Hi {{name}},</p>\n<p>${title}. ${body}</p>\n<p><a href="{{link}}">Open it in AMPM</a></p>\n<p>${more}</p>`,
    text: `Hi {{name}},\n\n${title}. ${body}\n\nOpen it in AMPM:\n{{link}}\n\n${more}`,
  };
}

/** The staff notices whose email goes beside them, each with its push wording where it has one (D-245). */
export const STAFF_NOTICE_TEMPLATES: Readonly<Record<string, NotificationTemplate>> =
  Object.fromEntries(
    Object.entries(STAFF_NOTICES)
      .filter(([, notice]) => notice.email === "beside")
      .map(([key, notice]) => [key, { ...PUSH_ONLY_TEMPLATES[key], email: emailOf(notice) }]),
  );

/**
 * The app path a staff notice's email links to, or null for a notice with no email beside it.
 *
 * @example
 * staffNoticePath("enquiry.submitted", enquiryId); // "/enquiries/<id>"
 */
export function staffNoticePath(templateKey: string, entityId: string | null): string | null {
  const notice = STAFF_NOTICES[templateKey];
  if (notice?.email !== "beside") return null;
  return PATHS[notice.subject](entityId === null ? null : encodeURIComponent(entityId));
}
