import { z } from "zod";

import { isoDateTime } from "./common.js";
import { contactPreference } from "./leads.js";

/*
 * The "Your wedding" step (CP-11, Q2, D-218): before paying for a plan, the client tells AMPM who is
 * marrying, where they would like to, roughly when, and how to reach them. The details live on the
 * client account (CLIENT class); the client reads and edits only their own.
 */

const coupleName = z.string().trim().min(1, "Enter a name").max(120);

/**
 * The client's wedding details as they stand (`GET /crm/portal/wedding`). Until the client confirms
 * them (`confirmedAt`), the empty ones are filled from the enquiry they came from, so they only check
 * what AMPM already knows.
 */
export const weddingDetailsView = z
  .object({
    brideName: z.string().nullable(),
    groomName: z.string().nullable(),
    preferredLocations: z.string().nullable(),
    tentativeDateFrom: z.iso.date().nullable(),
    tentativeDateTo: z.iso.date().nullable(),
    contactPreference: contactPreference.nullable(),
    confirmedAt: isoDateTime.nullable(),
  })
  .strict();
export type WeddingDetailsView = z.infer<typeof weddingDetailsView>;

/**
 * The client confirms their wedding details (`PUT /crm/portal/wedding`): the couple's names, where,
 * how to reach them, and optional tentative dates that must not run backwards. The couple's names
 * then name the account ("Bride & Groom", D-158).
 */
export const weddingDetailsRequest = z
  .object({
    brideName: coupleName,
    groomName: coupleName,
    preferredLocations: z.string().trim().min(2, "Tell us where you'd like to marry").max(2000),
    tentativeDateFrom: z.iso.date().nullable(),
    tentativeDateTo: z.iso.date().nullable(),
    contactPreference,
  })
  .strict()
  .refine((v) => v.tentativeDateTo === null || v.tentativeDateFrom !== null, {
    message: "Give the first date too",
    path: ["tentativeDateFrom"],
  })
  .refine(
    (v) => !v.tentativeDateFrom || !v.tentativeDateTo || v.tentativeDateTo >= v.tentativeDateFrom,
    { message: "The end date is before the start date", path: ["tentativeDateTo"] },
  );
export type WeddingDetailsRequest = z.infer<typeof weddingDetailsRequest>;
