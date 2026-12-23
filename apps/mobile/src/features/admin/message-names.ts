/*
 * What each message AMPM sends is called, and when it goes out (Admin-Messages). The keys are the code's:
 * a message is written once in the settings and sent by the code that names it. No fetching. A key with no
 * entry still reads, from its own words.
 */

/** The groups the page sorts the messages into, in the order it shows them. */
export const MESSAGE_AREAS = [
  { area: "accounts", label: "Signing in" },
  { area: "plans", label: "Plans" },
  { area: "enquiries", label: "Hotel enquiries" },
  { area: "leads", label: "Leads" },
  { area: "hotels", label: "To hotels" },
  { area: "system", label: "To the team" },
] as const;
export type MessageArea = (typeof MESSAGE_AREAS)[number]["area"];

interface MessageMeta {
  readonly name: string;
  readonly when: string;
}

const MESSAGES: Readonly<Record<string, MessageMeta>> = {
  "auth.client_otp": { name: "Sign-in code", when: "When a client signs in with their phone" },
  "auth.new_device": { name: "New sign-in", when: "When an account is opened on a new device" },
  "auth.password_changed": {
    name: "Password changed",
    when: "When a colleague sets a new password",
  },
  "auth.email_changed": {
    name: "Sign-in email changed",
    when: "When you correct the email a colleague signs in with",
  },
  "auth.password_reset": { name: "Password reset", when: "When someone forgets their password" },
  "staff.invite": { name: "Invite to the team", when: "When you invite a colleague" },
  "client.invite": { name: "Invite to a client", when: "When you invite a client to the app" },
  "client_account.suspended": { name: "Account paused", when: "When a client’s account is paused" },
  "client_account.reinstated": {
    name: "Account open again",
    when: "When a paused account is opened again",
  },
  "agreement.sent": { name: "Agreement to accept", when: "When an agreement is sent to a client" },
  "chat.message": { name: "Reply in chat", when: "When you reply and the client is away" },
  "subscription.activated": { name: "Plan started", when: "When a client’s plan starts" },
  "subscription.expiring": { name: "Plan ends soon", when: "Some days before a plan ends" },
  "subscription.expired": { name: "Plan ended", when: "When a plan ends" },
  "subscription.suspended": { name: "Plan paused", when: "When a plan is paused" },
  "subscription.resumed": { name: "Plan open again", when: "When a paused plan is opened again" },
  "subscription.cancelled": { name: "Plan cancelled", when: "When a plan is cancelled" },
  "subscription.extended": { name: "Plan extended", when: "When a plan’s end date moves later" },
  "subscription.paid_after_cancel": {
    name: "Payment for a cancelled plan",
    when: "When money comes in after a plan was cancelled",
  },
  "enquiry.submitted": { name: "New hotel enquiry", when: "When a client sends an enquiry" },
  "enquiry.assigned": { name: "Enquiry given to you", when: "When an enquiry is given to someone" },
  "wedding.team_joined": {
    name: "Joined a wedding’s team",
    when: "When someone is put on a wedding’s team",
  },
  "wedding.family_joined": {
    name: "Wedding open to the family",
    when: "When a client who signs in already is put on their wedding",
  },
  "wedding.lead_given": {
    name: "Wedding given to you",
    when: "When someone is given a wedding to run",
  },
  "wedding.planning_started": {
    name: "Planning started",
    when: "When you start planning a client’s wedding",
  },
  "wedding.on_hold": {
    name: "Wedding on hold",
    when: "When you put a client’s wedding on hold",
  },
  "wedding.resumed": {
    name: "Wedding under way again",
    when: "When a wedding on hold starts again",
  },
  "wedding.planning_started.team": {
    name: "Planning started, to the team",
    when: "When planning starts on a wedding someone is on",
  },
  "wedding.on_hold.team": {
    name: "Wedding on hold, to the team",
    when: "When a wedding someone is on goes on hold",
  },
  "wedding.resumed.team": {
    name: "Wedding under way again, to the team",
    when: "When a wedding someone is on starts again",
  },
  "wedding.approvals_started.team": {
    name: "Wedding with the client, to the team",
    when: "When a wedding someone is on moves on to the family’s approvals",
  },
  "wedding.getting_ready.team": {
    name: "Wedding getting ready, to the team",
    when: "When the key approvals are in and a wedding someone is on moves on",
  },
  "approval.requested": {
    name: "Answer needed from the family",
    when: "When you share something a wedding’s family must approve",
  },
  "approval.reminder": {
    name: "Reminder to answer",
    when: "Some days before the day you asked a family to answer by",
  },
  "approval.asked_again": {
    name: "Reminder you send",
    when: "When you press Remind on a wedding’s approvals",
  },
  "approval.recorded": {
    name: "Answer written down",
    when: "When you write down an answer someone gave you on a call",
  },
  "approval.settled": {
    name: "Family has answered",
    when: "When one of the family settles it, to the others who were asked",
  },
  "approval.sent": {
    name: "Family asked, to the team",
    when: "When something you shared goes to a family for their answer",
  },
  "budget.answered": {
    name: "Family’s answer on the budget",
    when: "When a family answers about a line of their budget, to whoever asked them",
  },
  "request.question": {
    name: "Question about a request",
    when: "When you ask a family about something they asked for",
  },
  "request.answered": {
    name: "Request answered",
    when: "When you answer a family, or say yes or no to a change they asked for",
  },
  "request.done": {
    name: "Request done",
    when: "When something a family asked for is done",
  },
  "request.message": {
    name: "Message about a request",
    when: "When you write to a family about something they asked for, without answering it yet",
  },
  "request.written_down": {
    name: "Request written down",
    when: "When you write down what a family asked for on a call",
  },
  "request.given": {
    name: "Request given to someone",
    when: "When someone is given a family’s request to answer",
  },
  "request.note": {
    name: "Note on a request",
    when: "When someone leaves the team a note on a family’s request",
  },
  "request.sent": {
    name: "New request from a family",
    when: "When a family asks for something, to whoever runs the wedding",
  },
  "request.replied": {
    name: "Family wrote back",
    when: "When a family writes about their request, to whoever has it",
  },
  "request.withdrawn": {
    name: "Request taken back",
    when: "When a family takes back something they asked for",
  },
  "task.given": { name: "New task", when: "When someone is given a task" },
  "task.ready": {
    name: "Task can start",
    when: "When what a task was waiting for is done, to whoever does it",
  },
  "task.stuck": {
    name: "Task stuck",
    when: "When a task is marked stuck, to whoever gave it out and whoever runs the wedding",
  },
  "task.comment": {
    name: "Comment on a task",
    when: "When someone writes on a task, to the others on it",
  },
  "enquiry.opened_for_you": {
    name: "Enquiry opened for a client",
    when: "When you open an enquiry for a client",
  },
  "enquiry.status_changed": {
    name: "Enquiry moved on",
    when: "When an enquiry reaches its next step",
  },
  "enquiry.confirmed": { name: "Booking confirmed", when: "When a hotel booking is confirmed" },
  "enquiry.proposal_accepted": { name: "Proposal accepted", when: "When a client says yes" },
  "enquiry.proposal_declined": { name: "Proposal declined", when: "When a client says no" },
  "enquiry.proposal_revision_requested": {
    name: "Changes to a proposal",
    when: "When a client asks for changes",
  },
  "proposal.shared": { name: "Proposal ready", when: "When a proposal is shared with a client" },
  "proposal.comment_from_ampm": {
    name: "Your comment on a proposal",
    when: "When you write to a client about a proposal",
  },
  "proposal.comment_from_client": {
    name: "Client’s comment on a proposal",
    when: "When a client writes about a proposal",
  },
  "consultancy.milestone_overdue": {
    name: "Booking step overdue",
    when: "When a step of a booking passes its date",
  },
  "crm.enquiry_received": {
    name: "New website enquiry",
    when: "When someone writes on the website",
  },
  "crm.demo_requested": { name: "New demo request", when: "When someone asks for a demo" },
  "crm.demo_granted": { name: "Demo ready", when: "When you open a demo for someone" },
  "crm.demo_contact": { name: "Question from a demo", when: "When someone writes from the demo" },
  "crm.hotel_assistance_demo": {
    name: "Hotel help from a demo",
    when: "When someone in the demo asks for hotel help",
  },
  "crm.access_help_received": {
    name: "Help signing in",
    when: "When someone asks for help signing in",
  },
  "crm.follow_up_due": { name: "Follow-up due", when: "When a follow-up with a lead is due" },
  "hotel_form.code": { name: "Hotel form code", when: "When a hotel opens its form" },
  "hotel_form.link": { name: "Hotel form link", when: "When you ask a hotel for its details" },
  "hotel_form.reminder": { name: "Hotel form reminder", when: "When a hotel has not answered yet" },
  "hotel_form.changes": { name: "Changes to a hotel form", when: "When you send a form back" },
  "hotel_form.thanks": { name: "Hotel form accepted", when: "When you accept a hotel’s answers" },
  "hotel_form.named_contact": {
    name: "Named as a contact",
    when: "When a hotel names someone as its contact",
  },
  "hotel_form.contact_changed": {
    name: "Contact details changed",
    when: "When a contact’s details are changed",
  },
  "hotels.rates_stale": { name: "Hotel rates out of date", when: "When hotel rates grow old" },
  "system.disk_low": { name: "Server space is low", when: "When the server’s disk fills up" },
  "system.disk_critical": {
    name: "Server space has run out",
    when: "When the server’s disk is almost full",
  },
  "system.hotel_form_digest": { name: "Hotel form, the day in brief", when: "Once a day" },
  "system.hotel_form_submitted": {
    name: "Hotel form sent in",
    when: "When a hotel sends its form",
  },
  "system.hotel_form_correction": {
    name: "Correction to a hotel form",
    when: "When a hotel asks to correct its form",
  },
  "system.hotel_form_sms_cap": {
    name: "Hotel form text limit",
    when: "When the day’s limit of text messages is reached",
  },
};

/** The copy of a message for a team: "Plan started, for sales". */
const FOR_TEAM: Readonly<Record<string, string>> = { sales: "sales", finance: "finance" };

function parts(key: string): { readonly base: string; readonly team: string | undefined } {
  const team = FOR_TEAM[key.slice(key.lastIndexOf(".") + 1)];
  return team ? { base: key.slice(0, key.lastIndexOf(".")), team } : { base: key, team: undefined };
}

/** A key as words, for one this list doesn't know: "booking.reminder" is "Booking reminder". */
function inWords(key: string): string {
  const words = key.replace(/[._-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

/** What a message is called: "Plan ends soon", or "Plan ends soon, for sales" for the team's own copy. */
export function messageName(key: string): string {
  const { base, team } = parts(key);
  const name = MESSAGES[base]?.name ?? inWords(base);
  return team ? `${name}, for ${team}` : name;
}

/** When it goes out: "When a proposal is shared with a client"; null for a key this list doesn't know. */
export function messageWhen(key: string): string | null {
  return MESSAGES[parts(key).base]?.when ?? null;
}

const AREA_OF_PREFIX: Readonly<Record<string, MessageArea>> = {
  auth: "accounts",
  staff: "accounts",
  client: "accounts",
  client_account: "accounts",
  subscription: "plans",
  enquiry: "enquiries",
  proposal: "enquiries",
  consultancy: "enquiries",
  agreement: "enquiries",
  chat: "enquiries",
  approval: "enquiries",
  request: "enquiries",
  crm: "leads",
  hotel_form: "hotels",
};

/** The group a message belongs to; one with none of the known beginnings is the team's own. */
export function messageArea(key: string): MessageArea {
  return AREA_OF_PREFIX[key.split(".")[0] ?? ""] ?? "system";
}
