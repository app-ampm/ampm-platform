/** What a staff notice is about, which decides the screen it opens. */
export type StaffNoticeSubject =
  | "enquiry"
  | "enquiries"
  | "wedding"
  | "budget"
  | "payments"
  | "vendors"
  | "designs"
  | "invitations"
  | "menus"
  | "rooms"
  | "rooming"
  | "travel"
  | "guests"
  | "guest_help"
  | "history"
  | "readiness"
  | "runOfShow"
  | "roster"
  | "incidents"
  | "closing"
  | "clean_ups"
  | "files"
  | "request"
  | "task"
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

/**
 * One staff notice from its words, what it is about, and how it goes by email.
 *
 *   say("A follow-up is due", "Open the lead to see it.", "lead", "beside");
 */
export const say = (
  title: string,
  body: string,
  subject: StaffNoticeSubject,
  email: StaffNoticeEmail,
): StaffNotice => ({ title, body, subject, email });
