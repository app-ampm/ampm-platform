import { z } from "zod";

import { isoDateTime, uuid } from "./common.js";
import { indianPhone } from "./leads.js";

/*
 * Contracts for a lead's demo access (TW-11 "Grant demo", Flow 1, D-205). Sales grants a demo to a
 * lead; that creates one demo login and a demo account for it, which the prospect opens with a mobile
 * code (AUTH-06). The view is staff-facing and INTERNAL like every lead field: no client or demo
 * principal ever reads it.
 */

/** Grant (or re-grant) a lead's demo. `phone` defaults to the lead's own mobile when left out. */
export const leadDemoGrantRequest = z.object({ phone: indianPhone.optional() }).strict();
export type LeadDemoGrantRequest = z.infer<typeof leadDemoGrantRequest>;

/** `active`: the prospect can sign in. `revoked`: Sales took the demo away; granting again restores it. */
export const leadDemoStatus = z.enum(["active", "revoked"]);
export type LeadDemoStatus = z.infer<typeof leadDemoStatus>;

/** A lead's demo as Sales sees it: the mobile it opens with and when it was last used. */
export const leadDemoView = z.object({
  accountId: uuid,
  userId: uuid,
  phone: z.string().nullable(),
  status: leadDemoStatus,
  /** When the demo was last granted or revoked. */
  changedAt: isoDateTime,
  lastSignInAt: isoDateTime.nullable(),
});
export type LeadDemoView = z.infer<typeof leadDemoView>;

/** A lead's demo, or `null` when it never had one. */
export const leadDemoResponse = z.object({ demo: leadDemoView.nullable() });
export type LeadDemoResponse = z.infer<typeof leadDemoResponse>;
