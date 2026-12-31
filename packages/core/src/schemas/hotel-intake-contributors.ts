import { z } from "zod";

import { cursorQuery, isoDateTime, page, storableText, uuid } from "./common.js";
import {
  hotelFormDesignation,
  hotelFormMobile,
  hotelFormPersonName,
  HOTEL_FORM_NAME_MAX,
} from "./hotel-form.js";
import {
  hotelFormCodeDelivery,
  hotelInfoRequestConsentKind,
  hotelInfoRequestEventType,
  hotelInfoRequestStatus,
  hotelInfoRequestWithdrawalSource,
} from "./hotel-info-requests.js";

/*
 * The Super Admin's contributor-privacy tool (Slice 14c, D-201; plan §4.9 and decision 20): find the
 * people who filled in hotel information forms, export what AMPM holds about one, correct it, or mask it.
 * Every route is the Super Admin's alone (`admin.hotel_form_contributors.*`) and audited. A contributor's
 * name, designation and mobile are RESTRICTED-CONTACT.
 */

/** The fewest characters a search takes: a name's two letters, or four digits of a mobile. */
export const HOTEL_INTAKE_SEARCH_MIN = 2;

/**
 * `GET /admin/hotel-intake/contributors`: a name (any part, case ignored) or a mobile (its digits, any
 * part), newest first; the cursor is the id of the last one shown.
 *
 * @example
 * hotelIntakeContributorQuery.parse({ q: "asha" }); // { q: "asha", limit: 50 }
 */
export const hotelIntakeContributorQuery = cursorQuery.extend({
  cursor: uuid.optional(),
  q: z
    .string()
    .trim()
    .min(HOTEL_INTAKE_SEARCH_MIN, "Type at least two characters of a name or a mobile")
    .max(HOTEL_FORM_NAME_MAX),
});
export type HotelIntakeContributorQuery = z.infer<typeof hotelIntakeContributorQuery>;

/** One contributor found: who, on which request, and whether they asked for removal, were removed or masked. */
export const hotelIntakeContributor = z.object({
  id: uuid,
  requestId: uuid,
  reference: z.string(),
  hotelName: z.string(),
  requestStatus: hotelInfoRequestStatus,
  isTest: z.boolean(),
  fullName: z.string(),
  designation: z.string(),
  phone: z.string(),
  codeEnteredAt: isoDateTime,
  lastSeenAt: isoDateTime.nullable(),
  /** When they asked on the form for their details to be removed; masking is what answers it (D-279). */
  removalRequestedAt: isoDateTime.nullable(),
  removedAt: isoDateTime.nullable(),
  maskedAt: isoDateTime.nullable(),
});
export type HotelIntakeContributor = z.infer<typeof hotelIntakeContributor>;

export const hotelIntakeContributorPage = page(hotelIntakeContributor);
export type HotelIntakeContributorPage = z.infer<typeof hotelIntakeContributorPage>;

/** A consent the contributor gave, with the address it came from until that is masked. */
const exportedConsent = z.object({
  kind: hotelInfoRequestConsentKind,
  textVersion: z.string(),
  granted: z.boolean(),
  recordedAt: isoDateTime,
  ipAddress: z.string().nullable(),
  withdrawnAt: isoDateTime.nullable(),
  withdrawalSource: hotelInfoRequestWithdrawalSource.nullable(),
});

/** A code the contributor asked for: when, how it was delivered, its session, address and browser. */
const exportedChallenge = z.object({
  createdAt: isoDateTime,
  delivery: hotelFormCodeDelivery,
  usedAt: isoDateTime.nullable(),
  sessionStartedAt: isoDateTime.nullable(),
  sessionEndedAt: isoDateTime.nullable(),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
});

/**
 * `GET /admin/hotel-intake/contributors/:id/export`: everything AMPM holds about one contributor, for a
 * request under the data protection law: their details, consents, codes and sessions, the corrections they
 * sent and what they did on the request. Never the code or session hashes (SECRET).
 */
export const hotelIntakeContributorExport = z.object({
  exportedAt: isoDateTime,
  contributor: hotelIntakeContributor.extend({
    phoneVerifiedAt: isoDateTime.nullable(),
    codeDelivery: hotelFormCodeDelivery,
  }),
  consents: z.array(exportedConsent),
  challenges: z.array(exportedChallenge),
  corrections: z.array(z.object({ createdAt: isoDateTime, message: z.string() })),
  events: z.array(z.object({ eventType: hotelInfoRequestEventType, occurredAt: isoDateTime })),
});
export type HotelIntakeContributorExport = z.infer<typeof hotelIntakeContributorExport>;

/**
 * `PATCH /admin/hotel-intake/contributors/:id`: a correction the contributor asked for, one field or
 * more, each read as the form reads it (an Indian mobile, a designation of the list or the words typed).
 *
 * @example
 * hotelIntakeContributorCorrection.parse({ fullName: "Asha Rao" });
 */
export const hotelIntakeContributorCorrection = z
  .object({
    fullName: hotelFormPersonName.optional(),
    designation: hotelFormDesignation.optional(),
    phone: hotelFormMobile.optional(),
  })
  .strict()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    error: "Change at least one of the name, designation or mobile",
  });
export type HotelIntakeContributorCorrection = z.infer<typeof hotelIntakeContributorCorrection>;
export type HotelIntakeContributorCorrectionInput = z.input<
  typeof hotelIntakeContributorCorrection
>;

/** The longest reason a mask records. */
export const HOTEL_INTAKE_REASON_MAX = 500;

/**
 * `POST /admin/hotel-intake/contributors/:id/mask`: why (a removal request, a data protection request),
 * kept in the audit. Masking cannot be undone.
 *
 * @example
 * hotelIntakeContributorMask.parse({ reason: "Asked to be removed by email" });
 */
export const hotelIntakeContributorMask = z
  .object({
    reason: storableText()
      .min(3, "Say why, in a few words")
      .max(HOTEL_INTAKE_REASON_MAX, `Use at most ${HOTEL_INTAKE_REASON_MAX} characters`),
  })
  .strict();
export type HotelIntakeContributorMask = z.infer<typeof hotelIntakeContributorMask>;

/** What masking reached: the contributor's row, and how many of each of their other rows it cleared. */
export const hotelIntakeContributorMasked = z.object({
  contributor: hotelIntakeContributor,
  cleared: z.object({
    challenges: z.number().int().nonnegative(),
    consents: z.number().int().nonnegative(),
    corrections: z.number().int().nonnegative(),
    changes: z.number().int().nonnegative(),
  }),
});
export type HotelIntakeContributorMasked = z.infer<typeof hotelIntakeContributorMasked>;
