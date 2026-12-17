import { z } from "zod";

import { uuid } from "./common.js";
import { enquiryDetailsShape, hotelEnquiryClientView, withEnquiryChecks } from "./consultancy.js";
import { serviceKey } from "./service-agreements.js";

/*
 * The full CP-07 request (W5 slice 5c, D-227): one request for one or more hotels, sharing its dates,
 * party and notes, with the hotel-assistance services asked for; sent, or kept as a draft the client
 * finishes later. Each hotel becomes its own enquiry (one per account and hotel, AC-26). "Help me choose"
 * (no hotel yet) is not an enquiry: it opens a chat with the Hotel team about a destination.
 */

/** The most hotels one request names: the compare table's four, and a little room from the shortlist. */
export const ASSISTANCE_REQUEST_MAX_HOTELS = 6;

/**
 * One hotel-assistance service as CP-07 step 3 offers it: `chargeable` services are confirmed by an
 * agreement before work starts (U-3, AC-05.7) and say so; the others are included in the plan. Never a fee.
 */
export const assistanceServiceView = z
  .object({ key: serviceKey, name: z.string(), chargeable: z.boolean() })
  .strict();
export type AssistanceServiceView = z.infer<typeof assistanceServiceView>;

export const assistanceServiceList = z.object({ items: z.array(assistanceServiceView) }).strict();
export type AssistanceServiceList = z.infer<typeof assistanceServiceList>;

/** The request: the hotels, what is asked of AMPM, the shared details, and whether to keep it a draft. */
export const assistanceRequest = z
  .object({
    hotelIds: z
      .array(uuid)
      .min(1)
      .max(ASSISTANCE_REQUEST_MAX_HOTELS)
      .refine((ids) => new Set(ids).size === ids.length, "Each hotel once"),
    services: z
      .array(serviceKey)
      .min(1)
      .refine((keys) => new Set(keys).size === keys.length, "Each service once"),
    details: withEnquiryChecks(z.object(enquiryDetailsShape).strict()),
    asDraft: z.boolean().default(false),
  })
  .strict();
export type AssistanceRequest = z.infer<typeof assistanceRequest>;
export type AssistanceRequestInput = z.input<typeof assistanceRequest>;

/**
 * One hotel's enquiry after the request: written now (`existing: false`: a new one, or the client's own
 * draft saved or sent), or the account's open enquiry for that hotel left as it stands (`existing: true`).
 */
export const assistanceRequestItem = z
  .object({ enquiry: hotelEnquiryClientView, existing: z.boolean() })
  .strict();
export type AssistanceRequestItem = z.infer<typeof assistanceRequestItem>;

/** The enquiries, in the request's hotel order; a demo prospect's request goes to Sales instead (P-7). */
export const assistanceRequestResponse = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("enquiries"), items: z.array(assistanceRequestItem) }).strict(),
  z.object({ kind: z.literal("routed_to_sales") }).strict(),
]);
export type AssistanceRequestResponse = z.infer<typeof assistanceRequestResponse>;
