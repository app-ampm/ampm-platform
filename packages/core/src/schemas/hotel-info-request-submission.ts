import { z } from "zod";

import { isoDateTime, uuid } from "./common.js";
import { hotelFormPhotoPermission } from "./hotel-form.js";
import { hotelFormRevisionAnswers } from "./hotel-form-revision.js";

/*
 * The read-only submission the staff review opens (plan §4.6, TW-100, Slice 8b). It carries RESTRICTED-
 * CONTACT answers, contributors and corrections, so it has one audience: a holder of
 * `hotels.info_requests.update` (SA and HT). SM and PM, who read the request as the summary, are refused
 * the submission (403). The merge — four columns, row matching, Apply — is Slice 10; this is the read it
 * opens on, in the revision shape shared with it (`hotelFormRevisionAnswers`).
 */

/** A person who helped fill in the request, as the review lists them (RESTRICTED-CONTACT). */
export const hotelInfoRequestSubmissionContributor = z
  .object({
    id: uuid,
    fullName: z.string(),
    designation: z.string(),
    /** Their mobile was checked by an SMS code; false while codes are shown on screen (plan §4.6). */
    mobileChecked: z.boolean(),
  })
  .strict();
export type HotelInfoRequestSubmissionContributor = z.infer<
  typeof hotelInfoRequestSubmissionContributor
>;

/** A correction a contributor asked for after submitting, read by staff in the app (RESTRICTED-CONTACT). */
export const hotelInfoRequestCorrectionView = z
  .object({
    id: uuid,
    message: z.string(),
    createdAt: isoDateTime,
    /** When staff marked it handled; null while it is still open. */
    handledAt: isoDateTime.nullable(),
  })
  .strict();
export type HotelInfoRequestCorrectionView = z.infer<typeof hotelInfoRequestCorrectionView>;

/**
 * The read-only submission (plan §4.6). The header chips are `mobileChecked` (every contributor's mobile
 * checked by SMS; false while codes are on screen) and `photoPermission` (the submitter's answer to 7.5 on
 * this revision — `none` when they recorded none); the official-website chip is on the request's own
 * detail. `answers` is the immutable submitted revision, in the shape shared with the merge (Slice 10).
 */
export const hotelInfoRequestSubmissionView = z
  .object({
    requestId: uuid,
    revision: z.number().int().positive(),
    submittedAt: isoDateTime,
    answers: hotelFormRevisionAnswers,
    photoPermission: hotelFormPhotoPermission,
    mobileChecked: z.boolean(),
    contributors: z.array(hotelInfoRequestSubmissionContributor),
    corrections: z.array(hotelInfoRequestCorrectionView),
  })
  .strict();
export type HotelInfoRequestSubmissionView = z.infer<typeof hotelInfoRequestSubmissionView>;
