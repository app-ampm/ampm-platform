import type { LegalBlock } from "@ampm/core";

/**
 * What the refund page says until the Super Admin publishes one (D-242): the rule AMPM decided (Q3), in
 * plain words. Counsel's wording replaces it by publishing a refund page in the admin console.
 */
export const REFUND_STATEMENT: readonly LegalBlock[] = [
  {
    type: "paragraph",
    text: "AMPM does not refund the hotel discovery subscription. Its price, what it includes and how long it runs are shown before you pay, so please check them first.",
  },
  {
    type: "paragraph",
    text: "Renewing the subscription is a new purchase, and it is not refundable either.",
  },
  {
    type: "paragraph",
    text: "A service AMPM agrees with you separately, such as wedding management, follows the terms of its own agreement.",
  },
];
