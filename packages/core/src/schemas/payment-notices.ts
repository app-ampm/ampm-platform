import type { NoticeEmail } from "./client-notice-email";
import { say, type StaffNotice } from "./staff-notice";

/*
 * What is said of a wedding's payments (slice 3d, D-325), by template key. No amount and no invoice number is
 * in any of them: those are read in the app, after sign-in.
 */

const PAYMENT_PAGE = "/portal/wedding/payments/{id}";

/** To the wedding's family; each opens the milestone. */
export const PAYMENT_NOTICE_EMAILS: Readonly<Record<string, NoticeEmail>> = {
  "payment.invoice_sent": {
    subject: "AMPM sent you an invoice",
    line: "AMPM has sent the next invoice for your wedding. You can read it, and see the day it is due and what to write on the bank transfer.",
    action: "Open the invoice",
    path: PAYMENT_PAGE,
  },
  "payment.invoice_paid": {
    subject: "The invoice for your wedding payment",
    line: "AMPM has sent the invoice for a wedding payment you’ve already made. There’s nothing to pay on it.",
    action: "Open the invoice",
    path: PAYMENT_PAGE,
  },
  "payment.due_soon": {
    subject: "A wedding payment is due soon",
    line: "A payment for your wedding is due in the next few days. If it is on its way, you don’t need to do anything.",
    action: "See the payment",
    path: PAYMENT_PAGE,
  },
  "payment.late": {
    subject: "A wedding payment is late",
    line: "The day of a payment for your wedding has passed and AMPM hasn’t seen it yet. If you’ve paid, tell AMPM and they’ll look for it.",
    action: "See the payment",
    path: PAYMENT_PAGE,
  },
  "payment.received": {
    subject: "AMPM has your payment",
    line: "AMPM has received a payment for your wedding. Thank you.",
    action: "See what you’ve paid",
    path: PAYMENT_PAGE,
  },
};

/** To whoever runs the wedding, and to Finance when a family says it has paid (D-326). */
export const PAYMENT_STAFF_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "payment.said_paid": say(
    "A family says it has paid",
    "Look for it in the bank, then write it down on the milestone.",
    "payments",
    "beside",
  ),
  "payment.milestone_paid": say(
    "A family paid a milestone",
    "Open the wedding’s payments to see what comes next.",
    "payments",
    "none",
  ),
};
