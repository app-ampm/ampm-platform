import type { Href } from "expo-router";

/** What a staff notice says, and the screen it opens (null when it is about nothing with a screen). */
interface StaffNotice {
  readonly title: string;
  readonly body: string;
  readonly href: (entityId: string | null) => Href | null;
}

const enquiryHref = (id: string | null): Href => (id ? `/enquiries/${id}` : "/enquiries");
const leadHref = (id: string | null): Href => (id ? `/leads/${id}` : "/leads");
const accountHref = (id: string | null): Href => (id ? `/leads/accounts/${id}` : "/leads/accounts");
/** Finance has no client pages of its own; its report lists every plan and payment (D-127). */
const financeHref = (): Href => "/finance";
const formsHref = (): Href => "/hotels-admin/requests";
const nowhere = (): null => null;

const say = (title: string, body: string, href: StaffNotice["href"]): StaffNotice => ({
  title,
  body,
  href,
});

/**
 * The team's in-app notices by template key (D-250): each says what happened and opens its enquiry,
 * lead or client. The keys are core's staff topics (NOTIFICATION_TOPICS), and a test holds them equal,
 * so a new staff notice cannot arrive without words.
 */
export const STAFF_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "enquiry.submitted": say(
    "New hotel enquiry",
    "A client sent one. Open it to start.",
    enquiryHref,
  ),
  "enquiry.assigned": say(
    "A hotel enquiry was assigned to you",
    "Open it to see what is needed.",
    enquiryHref,
  ),
  "enquiry.proposal_accepted": say(
    "A client accepted a proposal",
    "Record the booking milestones, then confirm the enquiry.",
    enquiryHref,
  ),
  "enquiry.proposal_declined": say(
    "A client declined a proposal",
    "Open the enquiry to see where it stands.",
    enquiryHref,
  ),
  "enquiry.proposal_revision_requested": say(
    "A client asked for changes to a proposal",
    "Open the enquiry to see what they asked.",
    enquiryHref,
  ),
  "proposal.comment_from_client": say(
    "A client commented on a proposal",
    "Open the enquiry to read it and reply.",
    enquiryHref,
  ),
  "crm.enquiry_received": say("New website enquiry", "Open the lead to follow it up.", leadHref),
  "crm.access_help_received": say(
    "Someone needs help signing in",
    "Open the lead to help them.",
    leadHref,
  ),
  "crm.demo_requested": say("New demo request", "Open the lead to set it up.", leadHref),
  "crm.follow_up_due": say("A follow-up is due", "Open the lead to see it.", leadHref),
  "crm.demo_contact": say(
    "A demo prospect wants to talk",
    "Open the lead to see what they asked.",
    leadHref,
  ),
  "crm.hotel_assistance_demo": say(
    "A demo prospect asked for hotel help",
    "Open the lead to see what they asked for.",
    leadHref,
  ),
  "subscription.activated.sales": say(
    "Your client's plan is active",
    "Their payment is in. Open the client to see the plan.",
    accountHref,
  ),
  "subscription.expiring.sales": say(
    "Your client's plan ends soon",
    "Open the client to talk about renewing.",
    accountHref,
  ),
  "subscription.expired.sales": say(
    "Your client's plan has ended",
    "Open the client to talk about renewing.",
    accountHref,
  ),
  "subscription.suspended.sales": say(
    "Your client's plan is paused",
    "Open the client to see the reason.",
    accountHref,
  ),
  "subscription.resumed.sales": say(
    "Your client's plan is active again",
    "Open the client to see the plan.",
    accountHref,
  ),
  "subscription.cancelled.sales": say(
    "Your client's plan was cancelled",
    "Open the client to see the plan.",
    accountHref,
  ),
  "subscription.extended.sales": say(
    "Your client's plan was extended",
    "Open the client to see the new end date.",
    accountHref,
  ),
  "client_account.suspended.sales": say(
    "Your client's account was suspended",
    "Open the client to see the reason.",
    accountHref,
  ),
  "client_account.reinstated.sales": say(
    "Your client's account was restored",
    "They can sign in again.",
    accountHref,
  ),
  "subscription.suspended.finance": say(
    "A client's plan was paused",
    "The plans report shows it.",
    financeHref,
  ),
  "subscription.resumed.finance": say(
    "A client's plan is active again",
    "The plans report shows it.",
    financeHref,
  ),
  "subscription.paid_after_cancel.finance": say(
    "A payment came in for a cancelled plan",
    "Decide whether to refund it or start a new plan.",
    financeHref,
  ),
  "consultancy.milestone_overdue": say(
    "A booking milestone is overdue",
    "Open the enquiries to follow it up with the client.",
    () => "/enquiries",
  ),
  "hotels.rates_stale": say(
    "Some hotel rates are out of date",
    "Open the verification queue to check them.",
    () => "/hotels-admin/verifications",
  ),
  "system.hotel_form_submitted": say(
    "A hotel sent its information form",
    "Open the form requests to review it.",
    formsHref,
  ),
  "system.hotel_form_correction": say(
    "A hotel asked for a correction",
    "Open the form requests to see it.",
    formsHref,
  ),
  "system.hotel_form_withdrawal": say(
    "A hotel withdrew its information",
    "Open the form requests to see it.",
    formsHref,
  ),
  "system.hotel_form_digest": say(
    "Hotel form summary",
    "Open the form requests to see what is waiting.",
    formsHref,
  ),
  "system.disk_space": say(
    "AMPM's server is running out of space",
    "Free some disk space soon, before uploads stop.",
    nowhere,
  ),
  "system.hotel_form_sms_cap": say(
    "The hotel form's SMS limit was reached",
    "No more form codes go by SMS until the limit resets.",
    nowhere,
  ),
};
