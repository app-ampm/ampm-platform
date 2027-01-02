import type { Href } from "expo-router";

import type { NoticeTemplate } from "./notices.format";

/** The page of the payment a notice is about (CP-26). One with no payment named opens the wedding. */
const paymentHref = (id: string | null): Href =>
  id ? `/portal/wedding/payments/${id}` : "/portal/wedding";

/**
 * What a family reads of its wedding's payments (D-325), by template key. No amount is in any of them, as the
 * emails beside them hold none: it is read on the page each opens.
 */
export const PAYMENT_NOTICES: Readonly<Record<string, NoticeTemplate>> = {
  "payment.invoice_sent": (entityId) => ({
    title: "AMPM sent you an invoice",
    body: "Open it to see the day it’s due and how to pay.",
    href: paymentHref(entityId),
  }),
  "payment.invoice_paid": (entityId) => ({
    title: "AMPM sent you an invoice",
    body: "You’ve paid it already, so there’s nothing to do.",
    href: paymentHref(entityId),
  }),
  "payment.due_soon": (entityId) => ({
    title: "A wedding payment is due soon",
    body: "If it’s on its way, you don’t need to do anything.",
    href: paymentHref(entityId),
  }),
  "payment.late": (entityId) => ({
    title: "A wedding payment is late",
    body: "If you’ve paid, tell AMPM and they’ll look for it.",
    href: paymentHref(entityId),
  }),
  "payment.received": (entityId) => ({
    title: "AMPM has your payment",
    body: "Thank you. Open it to see what you’ve paid.",
    href: paymentHref(entityId),
  }),
};
