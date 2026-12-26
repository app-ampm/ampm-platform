import type { NoticeEmail } from "./client-notice-email";
import { DESIGN_NOTICE_EMAILS } from "./design-notices";
import { FILE_NOTICE_EMAILS } from "./file-notices";
import type { NotificationTemplate } from "./notification-templates";
import { PAYMENT_NOTICE_EMAILS } from "./payment-notices";
import { PUSH_ONLY_TEMPLATES } from "./push-templates";
import { VENDOR_NOTICE_EMAILS } from "./vendor-notices";

/**
 * The email that goes beside a client's in-app notice (D-250), by template key: every notice a client's
 * plan, hotel enquiries, agreements and wedding send, since a client who is not in the app would otherwise never
 * hear that a proposal waits for them. It says what happened and links to it; amounts, hotel names and
 * anything a person typed are read in the app, after sign-in.
 */
const CLIENT_NOTICE_EMAILS: Readonly<Record<string, NoticeEmail>> = {
  ...PAYMENT_NOTICE_EMAILS,
  ...VENDOR_NOTICE_EMAILS,
  ...DESIGN_NOTICE_EMAILS,
  ...FILE_NOTICE_EMAILS,
  "proposal.shared": {
    subject: "Your hotel proposal is ready",
    line: "AMPM has shared a hotel proposal with you. You can read it, ask a question about it, accept it or ask for changes.",
    action: "Open the proposal",
    path: "/portal/proposals/{id}",
  },
  "proposal.comment_from_ampm": {
    subject: "AMPM commented on your proposal",
    line: "AMPM has written to you about your hotel proposal.",
    action: "Read it and reply",
    path: "/portal/proposals/{id}",
  },
  "enquiry.status_changed": {
    subject: "Your enquiry has an update",
    line: "There is an update on your hotel enquiry.",
    action: "Open your enquiry",
    path: "/portal/requests/{id}",
  },
  "enquiry.confirmed": {
    subject: "Your hotel booking is confirmed",
    line: "AMPM has confirmed your hotel booking. Your enquiry shows its steps.",
    action: "Open your booking",
    path: "/portal/requests/{id}",
  },
  "enquiry.opened_for_you": {
    subject: "AMPM opened an enquiry for you",
    line: "AMPM has opened a hotel enquiry on your behalf. You can see its details and follow it.",
    action: "Open your enquiry",
    path: "/portal/requests/{id}",
  },
  "visit.proposed": {
    subject: "A hotel visit is planned for you",
    line: "AMPM has planned a visit to your hotel. Your enquiry shows the day, and AMPM will confirm it with you.",
    action: "See your visit",
    path: "/portal/requests/{id}",
  },
  "visit.confirmed": {
    subject: "Your hotel visit is confirmed",
    line: "Your visit to the hotel is confirmed. Your enquiry shows the day.",
    action: "See your visit",
    path: "/portal/requests/{id}",
  },
  "visit.moved": {
    subject: "Your hotel visit has a new day",
    line: "AMPM has moved your visit to the hotel to another day. Your enquiry shows the new one.",
    action: "See your visit",
    path: "/portal/requests/{id}",
  },
  "visit.cancelled": {
    subject: "Your hotel visit was cancelled",
    line: "Your visit to the hotel was cancelled. Your enquiry shows where it stands.",
    action: "Open your enquiry",
    path: "/portal/requests/{id}",
  },
  "visit.reminder": {
    subject: "Your hotel visit is coming up",
    line: "Your visit to the hotel is coming up. Your enquiry shows the day.",
    action: "See your visit",
    path: "/portal/requests/{id}",
  },
  "booking.step_added": {
    subject: "Your booking has new steps",
    line: "AMPM has added the steps to book your hotel. Your enquiry shows each one and when it is due.",
    action: "See your booking steps",
    path: "/portal/requests/{id}",
  },
  "booking.step_done": {
    subject: "A step of your booking is done",
    line: "A step towards booking your hotel is done. Your enquiry shows what is left.",
    action: "See your booking steps",
    path: "/portal/requests/{id}",
  },
  "booking.step_due_soon": {
    subject: "A step of your booking is due soon",
    line: "A step towards booking your hotel is due soon. Your enquiry shows which one and when.",
    action: "See your booking steps",
    path: "/portal/requests/{id}",
  },
  "wedding.family_joined": {
    subject: "Your wedding is open in the app",
    line: "AMPM has added you to your wedding, so you can follow it in the app. You sign in as you do now.",
    action: "Open your wedding",
    path: "/portal/wedding?wedding={id}",
  },
  "wedding.planning_started": {
    subject: "AMPM has started planning your wedding",
    line: "The planning of your wedding has started. You can see the plan as it grows, and who at AMPM is working on it.",
    action: "Open your wedding",
    path: "/portal/wedding?wedding={id}",
  },
  "wedding.on_hold": {
    subject: "Your wedding planning is on hold",
    line: "AMPM has put the planning of your wedding on hold. You can still see everything, and nothing is lost. We will tell you when it starts again.",
    action: "Open your wedding",
    path: "/portal/wedding?wedding={id}",
  },
  "wedding.resumed": {
    subject: "Your wedding planning has started again",
    line: "AMPM is planning your wedding again, and everything is where you left it.",
    action: "Open your wedding",
    path: "/portal/wedding?wedding={id}",
  },
  "wedding.closed": {
    subject: "Your wedding is closed at AMPM",
    line: "Everything of your wedding is settled, and AMPM has closed it. You can still read and download all of it in the app, which says until which day. We would love to hear how it was: there is a short form for it on your home there. If anything is still open for you, write to us.",
    action: "Tell us how it was",
    path: "/portal?wedding={id}",
  },
  "wedding.photos_shared": {
    subject: "Your wedding photos are ready",
    line: "AMPM has put a link to your wedding photos in the app, on your home there.",
    action: "See your photos",
    path: "/portal?wedding={id}",
  },
  "wedding.reading_ends": {
    subject: "Your time to read your wedding is nearly over",
    line: "Your wedding is closed, and soon you can’t open it in the AMPM app any more. Your home there says which day is the last. Download what you want to keep before then.",
    action: "Open your wedding",
    path: "/portal?wedding={id}",
  },
  "wedding.reading_again": {
    subject: "You can read your wedding again",
    line: "AMPM has opened your wedding to you again in the app. Your home there says until which day.",
    action: "Open your wedding",
    path: "/portal?wedding={id}",
  },
  "approval.requested": {
    subject: "AMPM needs your answer",
    line: "AMPM has shared something for your wedding that needs an answer from your family. You can read it, say yes, or ask for changes.",
    action: "Read it and answer",
    path: "/portal/proposals/{id}",
    otherwise: "/portal/approvals",
  },
  "approval.reminder": {
    subject: "AMPM is waiting for your answer",
    line: "Something for your wedding still needs an answer from your family, and the day AMPM asked for it by is near.",
    action: "Read it and answer",
    path: "/portal/proposals/{id}",
    otherwise: "/portal/approvals",
  },
  "approval.asked_again": {
    subject: "AMPM is waiting for your family’s answer",
    line: "AMPM still needs your family’s answer on something for your wedding. You can see everything that’s waiting, with the soonest first.",
    action: "See what’s waiting",
    path: "/portal/approvals",
  },
  "approval.recorded": {
    subject: "AMPM wrote down your answer",
    line: "AMPM has written down the answer you gave them about your wedding. If it isn’t what you said, tell AMPM.",
    action: "See your answer",
    path: "/portal/proposals/{id}",
    otherwise: "/portal/approvals",
  },
  "approval.settled": {
    subject: "Your family has answered",
    line: "Someone in your family has given AMPM the answer it was waiting for. You don’t need to do anything.",
    action: "See the answer",
    path: "/portal/proposals/{id}",
    otherwise: "/portal/approvals",
  },
  "request.question": {
    subject: "AMPM has a question for you",
    line: "AMPM is working on something you asked for and needs to know a little more from you first.",
    action: "Read it and write back",
    path: "/portal/wedding/requests/{id}",
  },
  "request.answered": {
    subject: "AMPM has answered you",
    line: "AMPM has answered something you asked for. You can read the answer, and write back if you need to.",
    action: "Read the answer",
    path: "/portal/wedding/requests/{id}",
  },
  "request.done": {
    subject: "Something you asked for is done",
    line: "AMPM has done something you asked for.",
    action: "See your request",
    path: "/portal/wedding/requests/{id}",
  },
  "request.message": {
    subject: "AMPM wrote to you",
    line: "AMPM has written to you about something you asked for.",
    action: "Read it and write back",
    path: "/portal/wedding/requests/{id}",
  },
  "request.written_down": {
    subject: "AMPM wrote down what you asked for",
    line: "AMPM has written down something you asked for, so you can follow it in the app. If it isn’t quite right, write back there.",
    action: "See your request",
    path: "/portal/wedding/requests/{id}",
  },
  "agreement.sent": {
    subject: "AMPM sent you an agreement",
    line: "An agreement from AMPM is waiting for your acceptance.",
    action: "Read the agreement",
    path: "/portal/plan",
  },
  "subscription.activated": {
    subject: "Your AMPM plan is active",
    line: "Your AMPM plan is active and hotel discovery is open. Your plan page shows when it ends and your payments.",
    action: "Open your plan",
    path: "/portal/plan",
  },
  "subscription.expiring": {
    subject: "Your AMPM plan ends soon",
    line: "Your AMPM plan ends soon. Renew it to keep hotel discovery open.",
    action: "Open your plan",
    path: "/portal/plan",
  },
  "subscription.expired": {
    subject: "Your AMPM plan has ended",
    line: "Your AMPM plan has ended. Your saved hotels and enquiries are kept, and renewing opens hotel discovery again.",
    action: "Open your plan",
    path: "/portal/plan",
  },
  "subscription.suspended": {
    subject: "Your AMPM plan is paused",
    line: "Your AMPM plan is paused, so hotel discovery is closed for now. AMPM will be in touch.",
    action: "Open your plan",
    path: "/portal/plan",
  },
  "subscription.resumed": {
    subject: "Your AMPM plan is active again",
    line: "Your AMPM plan is active again and hotel discovery is open.",
    action: "Browse the hotels",
    path: "/hotels",
  },
  "subscription.cancelled": {
    subject: "Your AMPM plan was cancelled",
    line: "Your AMPM plan was cancelled. Your saved hotels and enquiries are kept.",
    action: "Open the app",
    path: "/portal",
  },
  "subscription.extended": {
    subject: "Your AMPM plan was extended",
    line: "AMPM has moved the end date of your plan later. Your plan page shows the new date.",
    action: "Open your plan",
    path: "/portal/plan",
  },
};

function emailOf({
  subject,
  line,
  action,
}: NoticeEmail): NonNullable<NotificationTemplate["email"]> {
  return {
    subject,
    html: `<p>Hi {{name}},</p>\n<p>${line}</p>\n<p><a href="{{link}}">${action}</a></p>`,
    text: `Hi {{name}},\n\n${line}\n\n${action}:\n{{link}}`,
  };
}

/** The client notices' templates: the email above beside each one's push wording (D-245). */
export const CLIENT_NOTICE_TEMPLATES: Readonly<Record<string, NotificationTemplate>> =
  Object.fromEntries(
    Object.entries(CLIENT_NOTICE_EMAILS).map(([key, email]) => [
      key,
      { ...PUSH_ONLY_TEMPLATES[key], email: emailOf(email) },
    ]),
  );

/**
 * The app path a client notice's email links to, or null for a notice that has no such email. What a family is
 * asked to approve opens by its kind: a hotel's proposal on its own page, anything else in their approvals.
 *
 * @example
 * clientNoticePath("proposal.shared", proposalId); // "/portal/proposals/<id>"
 */
export function clientNoticePath(
  templateKey: string,
  entityId: string | null,
  entityType: string | null = null,
): string | null {
  const email = CLIENT_NOTICE_EMAILS[templateKey];
  if (email === undefined) return null;
  const { path, otherwise } = email;
  if (otherwise !== undefined && entityType !== "hotel_proposal") return otherwise;
  if (!path.includes("{id}")) return path;
  return entityId === null ? null : path.replace("{id}", encodeURIComponent(entityId));
}
