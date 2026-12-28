import { z } from "zod";

import { isoDateTime, uuid } from "./common.js";
import { emailAddress, indianPhone } from "./leads.js";

/*
 * Contracts for a lead's demo access (TW-11, Flow 1, D-205). A lead who asks for the demo on the website gets it by
 * themselves (D-442); Sales opens one here for a lead added by hand, one who never typed their code, and one whose demo
 * was closed. Either way there is one demo login and one demo account for it, which the prospect opens with a code sent
 * to their mobile or email (AUTH-06). The view is staff-facing and INTERNAL like every lead field: no client or demo
 * principal ever reads it.
 */

/**
 * Grant (or re-grant) a lead's demo. Each address is the lead's own when left out, and null opens the demo without it; one
 * of the two is enough.
 */
export const leadDemoGrantRequest = z
  .object({ phone: indianPhone.nullish(), email: emailAddress.nullish() })
  .strict();
export type LeadDemoGrantRequest = z.infer<typeof leadDemoGrantRequest>;

/** `active`: the prospect can sign in. `revoked`: Sales took the demo away; granting again restores it. */
export const leadDemoStatus = z.enum(["active", "revoked"]);
export type LeadDemoStatus = z.infer<typeof leadDemoStatus>;

/** A lead's demo as Sales sees it: the mobile and email it opens with and when it was last used. */
export const leadDemoView = z.object({
  accountId: uuid,
  userId: uuid,
  phone: z.string().nullable(),
  email: z.string().nullable().default(null),
  /** The prospect opened it themselves, on the website (D-442); otherwise Sales did. */
  isSelfOpened: z.boolean().default(false),
  status: leadDemoStatus,
  /** When the demo was last granted or revoked. */
  changedAt: isoDateTime,
  lastSignInAt: isoDateTime.nullable(),
});
export type LeadDemoView = z.infer<typeof leadDemoView>;

/** A lead's demo, or `null` when it never had one. */
export const leadDemoResponse = z.object({ demo: leadDemoView.nullable() });
export type LeadDemoResponse = z.infer<typeof leadDemoResponse>;
