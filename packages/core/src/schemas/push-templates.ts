import type { NotificationTemplate } from "./notification-templates";

function push(title: string, body: string): NotificationTemplate {
  return { push: { title, body } };
}

/**
 * The push wording of the live chat notice (D-245), joined to its email and WhatsApp versions in
 * `DEFAULT_NOTIFICATION_TEMPLATES`.
 */
export const CHAT_PUSH = {
  title: "AMPM replied to you",
  body: "Open the conversation to read it.",
} as const;

/** As `CHAT_PUSH`, for a demo prospect asking to talk, which also goes by email. */
export const DEMO_CONTACT_PUSH = {
  title: "A demo prospect wants to talk",
  body: "Open the lead to see what they asked.",
} as const;

/**
 * The push version of each in-app notice that is also pushed to its person's phones (W8 slice 8c,
 * D-245), by template key. A push shows on a locked phone and passes through Expo, Apple and Google, so
 * it says what happened and nothing about whom: no name, hotel, amount or `{{value}}`, ever
 * (push-templates.test.ts). The app opens the subject after the tap.
 */
export const PUSH_ONLY_TEMPLATES: Readonly<Record<string, NotificationTemplate>> = {
  "enquiry.status_changed": push("Your enquiry has an update", "Open it to see where it stands."),
  "enquiry.confirmed": push("Your hotel booking is confirmed", "Open it to see its milestones."),
  "enquiry.opened_for_you": push(
    "AMPM opened an enquiry for you",
    "Open it to see the details and follow it.",
  ),
  "proposal.shared": push("Your hotel proposal is ready", "Open it to read it and decide."),
  "proposal.comment_from_ampm": push(
    "AMPM commented on your proposal",
    "Open it to read the reply.",
  ),
  "visit.proposed": push("A hotel visit is planned for you", "Open your enquiry to see the day."),
  "visit.confirmed": push("Your hotel visit is confirmed", "Open your enquiry to see the day."),
  "visit.moved": push("Your hotel visit has a new day", "Open your enquiry to see it."),
  "visit.cancelled": push("Your hotel visit was cancelled", "Open your enquiry to see more."),
  "visit.reminder": push("Your hotel visit is coming up", "Open your enquiry to see the day."),
  "booking.step_added": push("Your booking has new steps", "Open your enquiry to see them."),
  "booking.step_done": push(
    "A step of your booking is done",
    "Open your enquiry to see what is left.",
  ),
  "booking.step_due_soon": push(
    "A step of your booking is due soon",
    "Open your enquiry to see which one.",
  ),
  "agreement.sent": push("AMPM sent you an agreement", "It is waiting for your acceptance."),
  "subscription.activated": push("Your plan is active", "Hotel discovery is open."),
  "subscription.expiring": push("Your plan ends soon", "Renew it to keep hotel discovery open."),
  "subscription.expired": push("Your plan has ended", "Renew it to open hotel discovery again."),
  "subscription.suspended": push("Your plan is paused", "Open the app to see what to do next."),
  "subscription.resumed": push("Your plan is active again", "Hotel discovery is open."),
  "subscription.cancelled": push(
    "Your plan was cancelled",
    "Your saved hotels and enquiries are kept.",
  ),
  "subscription.extended": push("Your plan was extended", "Your home shows the new end date."),
  "enquiry.submitted": push("New hotel enquiry", "A client sent one. Open it to start."),
  "enquiry.assigned": push("A hotel enquiry was assigned to you", "Open it to see what is needed."),
  "enquiry.proposal_accepted": push("A client accepted a proposal", "Open the enquiry to go on."),
  "enquiry.proposal_declined": push(
    "A client declined a proposal",
    "Open the enquiry to see where it stands.",
  ),
  "enquiry.proposal_revision_requested": push(
    "A client asked for changes to a proposal",
    "Open the enquiry to see what they asked.",
  ),
  "proposal.comment_from_client": push(
    "A client commented on a proposal",
    "Open the enquiry to read it and reply.",
  ),
  "wedding.planning_started": push(
    "AMPM has started planning your wedding",
    "Open it to see who is working on it.",
  ),
  "wedding.on_hold": push("Your wedding planning is on hold", "Open the app to read more."),
  "wedding.resumed": push(
    "Your wedding planning has started again",
    "Everything is where you left it.",
  ),
  "wedding.family_joined": push(
    "Your wedding is open in the app",
    "AMPM added you to it. Open the app to see it.",
  ),
  "wedding.team_joined": push("You’re on a wedding’s team", "Open it to see where it stands."),
  "wedding.lead_given": push(
    "A wedding is yours to run",
    "Open it to see what is still to settle.",
  ),
  "wedding.planning_started.team": push(
    "Planning has started on one of your weddings",
    "Open it to see where it stands.",
  ),
  "wedding.on_hold.team": push("One of your weddings is on hold", "Open it to see the reason."),
  "wedding.resumed.team": push(
    "One of your weddings is under way again",
    "Open it to pick up where you left it.",
  ),
  "wedding.approvals_started.team": push(
    "One of your weddings is with the client",
    "Open it to see what they still have to answer.",
  ),
  "wedding.getting_ready.team": push(
    "One of your weddings is getting ready",
    "Its key approvals are in.",
  ),
  "wedding.ready.team": push("One of your weddings is ready", "Open it to see the days ahead."),
  "wedding.live.team": push("One of your weddings has begun", "Open it to see what is going on."),
  "wedding.not_ready.team": push(
    "One of your weddings isn’t ready after all",
    "Open it to see what is still open.",
  ),
  "wedding.not_live.team": push(
    "One of your weddings hasn’t begun after all",
    "Open it to see where it stands.",
  ),
  "wedding.closing.team": push("One of your weddings is over", "Open it to see what is left."),
  "wedding.closed.team": push("One of your weddings is closed", "Everything of it is settled."),
  "wedding.reopened.team": push("A closed wedding is open again", "Open it to see what is left."),
  "wedding.feedback_given": push("A family told you how it was", "Open it to read what they said."),
  "wedding.photos_shared": push("Your wedding photos are ready", "Open your home to see them."),
  "wedding.closed": push(
    "Your wedding is closed at AMPM",
    "Tell us how it was. You can still read all of it.",
  ),
  "wedding.reading_ends": push(
    "Your wedding is here a little longer",
    "Download what you want to keep of it.",
  ),
  "wedding.reading_again": push("You can read your wedding again", "Open it to see until when."),
  "closing.reading_over": push("A family’s time to read is over", "Ask to archive their wedding."),
  "closing.archive_asked": push(
    "Somebody asks to archive a wedding",
    "Open it to say yes or not yet.",
  ),
  "closing.archive_refused": push("A wedding isn’t archived yet", "Open it to read why."),
  "closing.archived": push("A wedding is archived", "The team can still read all of it."),
  "approval.requested": push("AMPM needs your answer", "Open it to read it and decide."),
  "approval.reminder": push("AMPM is waiting for your answer", "Open it to read it and decide."),
  "approval.asked_again": push(
    "AMPM is waiting for your family’s answer",
    "Open it to see what is waiting.",
  ),
  "approval.recorded": push("AMPM wrote down your answer", "Open it to check it is right."),
  "approval.settled": push("Your family has answered", "Open it to see what was decided."),
  "approval.sent": push("A family was asked for their answer", "You’ll hear when they give it."),
  "budget.answered": push("A family answered about their budget", "Open the budget to see it."),
  "vendor.answered": push("A family answered about a vendor", "Open the vendors to see it."),
  "vendor.written": push("A family wrote about a vendor", "Open the vendors to read it."),
  "vendor.contract_signed": push(
    "A vendor’s contract is signed",
    "Open the vendors to see who it is.",
  ),
  "design.given": push("A design is yours to work on", "Open the designs to read the brief."),
  "design.note": push("A colleague left a note on a design", "Open the designs to read it."),
  "design.answered": push("A family answered about a design", "Open the designs to see it."),
  "design.written": push("A family wrote about a design", "Open the designs to read it."),
  "invitation.answered": push(
    "A family answered about an invitation",
    "Open the invitations to see it.",
  ),
  "menu.answered": push("A family answered about a menu", "Open the menus to see it."),
  "guest.asked": push("A guest needs the RSVP team", "Open it to see who it is."),
  "guest.given": push("A guest is yours to help", "Open it to see what they need."),
  "guest.replied_late": push("A guest replied after the last day", "Open the guests to see who."),
  "rooms.release_near": push("Rooms go back to a hotel soon", "Open the rooms to see which."),
  "rooms.look_again": push("Rooms need another look", "Open the rooms to put it right."),
  "travel.look_again": push("A pickup needs another look", "Open the travel page to put it right."),
  "readiness.check_stuck": push("A check is stuck", "Open the checks to see what it needs."),
  "readiness.exception_asked": push(
    "Somebody asks for an exception",
    "Only a Super Admin can allow it.",
  ),
  "readiness.exception_answered": push(
    "An answer about an exception",
    "Open the checks to read it.",
  ),
  "run_of_show.sent": push("There is a new run of show", "Open it to see what is new."),
  "incidents.reported": push(
    "Something needs fixing at a wedding",
    "Open the incident to see what it is.",
  ),
  "incidents.serious": push("Something serious at a wedding", "Open the incident now."),
  "incidents.given": push("An incident is yours to see to", "Open it and say when you are on it."),
  "incidents.went_up": push("An incident needs you", "It went up to the Super Admins."),
  "incidents.said": push("There is news of an incident", "Open it to read it."),
  "incidents.fixed": push("An incident is fixed", "Open it to read what fixed it."),
  "incidents.reopened": push("An incident is back", "It was fixed and isn’t any more."),
  "closing.exception_asked": push(
    "A wedding is to close with something open",
    "Open it to answer.",
  ),
  "closing.exception_answered": push("An answer about closing a wedding", "Open it to read it."),
  "closing.exception_ended": push("Something is to settle again", "Open the wedding to see what."),
  "final_account.prepared": push("A final account waits for a yes", "Open it to look at it."),
  "final_account.approved": push("A final account is approved", "What it came to is settled."),
  "final_account.returned": push("A final account came back", "Open it to read why."),
  "final_account.late_bill": push("A bill came after a wedding closed", "Open its final account."),
  "roster.sent": push("Your times at a wedding", "Open them to see when you are needed."),
  "readiness.exception_ended": push("An exception is over", "Its check is open again."),
  "identity.opened": push(
    "Somebody opened an identity document",
    "Open the history to see who it was.",
  ),
  "vendor.sent": push("AMPM has vendors for you to look at", "Open it to see their work."),
  "vendor.reminder": push("AMPM is waiting to hear who you like", "Open it to choose."),
  "vendor.message": push("AMPM wrote to you about a vendor", "Open it to read it and write back."),
  "design.message": push("AMPM wrote to you about a design", "Open it to read it and write back."),
  "file.shared": push("AMPM shared a file with you", "Open your files to see it."),
  "file.added": push("A family sent a file", "Open the wedding’s files to see it."),
  "payment.invoice_sent": push("AMPM sent you an invoice", "Open it to see the day it is due."),
  "payment.invoice_paid": push("AMPM sent you an invoice", "You’ve paid it. Open it to read it."),
  "payment.due_soon": push("A wedding payment is due soon", "Open it to see how to pay."),
  "payment.late": push("A wedding payment is late", "Open it. If you’ve paid, tell AMPM."),
  "payment.received": push("AMPM has your payment", "Open it to see what you’ve paid."),
  "payment.said_paid": push(
    "A family says it has paid",
    "Open the wedding’s payments to see which.",
  ),
  "payment.milestone_paid": push(
    "A family paid a milestone",
    "Open the wedding’s payments to see it.",
  ),
  "request.question": push("AMPM has a question for you", "Open it to read it and write back."),
  "request.answered": push("AMPM has answered you", "Open what you asked for to read the answer."),
  "request.done": push("Something you asked for is done", "Open it to see what AMPM wrote."),
  "request.message": push("AMPM wrote to you", "It’s about something you asked for."),
  "request.written_down": push(
    "AMPM wrote down what you asked for",
    "Open it to check it is right, and to follow it.",
  ),
  "request.sent": push("A family asked for something", "Open it to read what they need."),
  "request.replied": push("A family wrote back", "Open it to read what they said."),
  "request.withdrawn": push("A family took a request back", "There’s nothing left to do for it."),
  "request.given": push("A family’s request is yours to answer", "Open it to see what they need."),
  "request.note": push("Someone left a note on a request", "Open it to read it."),
  "task.given": push("You have a new task", "Open it to see what is needed and by when."),
  "task.stuck": push("Someone is stuck on a task", "Open it to see what they are waiting on."),
  "task.ready": push("One of your tasks can start", "What it was waiting for is done."),
  "task.comment": push("Someone wrote on a task", "Open it to read it and answer."),
  "crm.enquiry_received": push("New website enquiry", "Open the lead to follow it up."),
  "crm.access_help_received": push("Someone needs help signing in", "Open the lead to help them."),
  "crm.demo_opened": push("Someone new is in the demo", "Open the lead to call them."),
  "crm.demo_requested": push(
    "A demo request needs you",
    "They haven’t got in. Open the lead to help.",
  ),
  "crm.follow_up_due": push("A follow-up is due", "Open the lead to see it."),
  "crm.hotel_assistance_demo": push(
    "A demo prospect asked for hotel help",
    "Open the lead to follow it up.",
  ),
};
