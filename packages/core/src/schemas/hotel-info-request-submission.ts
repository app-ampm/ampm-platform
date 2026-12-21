import { z } from "zod";

import { isoDateTime, uuid } from "./common.js";
import { contentKind } from "./content-kinds.js";
import { hotelReviewPhotoPermission } from "./hotel-form.js";
import { hotelFormFileSlot } from "./hotel-form-files.js";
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
    /** When they asked on the form for their details to be removed; null when they never did (D-279). */
    removalRequestedAt: isoDateTime.nullable(),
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

/** `PATCH …/:id/corrections/:correctionId`: staff have dealt with it, or put it back to do. */
export const hotelInfoRequestCorrectionUpdate = z.object({ isHandled: z.boolean() }).strict();
export type HotelInfoRequestCorrectionUpdate = z.infer<typeof hotelInfoRequestCorrectionUpdate>;

/**
 * A file the submitted revision lists (D-197 §3), as the review shows it (RESTRICTED-CONTACT: its name and
 * sender): its slot and row, its name as sent and caption, the kind and size of the bytes kept, whether a
 * document or a photo keeps it, who sent it (named to staff as the contributors are) and when it was kept, and whether it has since left the form. Its bytes open through
 * `POST /hotels-admin/info-requests/:id/files/:fileId/link`, a 15-minute link.
 */
export const hotelInfoRequestSubmissionFile = z
  .object({
    id: uuid,
    slot: hotelFormFileSlot,
    rowId: uuid.nullable(),
    name: z.string(),
    caption: z.string().nullable(),
    kind: contentKind,
    sizeBytes: z.number().int().positive(),
    keptAs: z.enum(["document", "photo"]),
    uploadedBy: z.string(),
    storedAt: isoDateTime,
    isRemoved: z.boolean(),
  })
  .strict();
export type HotelInfoRequestSubmissionFile = z.infer<typeof hotelInfoRequestSubmissionFile>;

/**
 * The read-only submission (plan §4.6). The header chips are `mobileChecked` (every contributor's mobile
 * checked by SMS; false while codes are on screen) and `photoPermission` (the submitter's answer to 7.5 on
 * this revision: `none` when they recorded none, `withdrawn` once they took a Yes back); the
 * official-website chip is on the request's own detail. `answers` is the immutable submitted revision, in the shape shared with the merge (Slice 10).
 */
export const hotelInfoRequestSubmissionView = z
  .object({
    requestId: uuid,
    revision: z.number().int().positive(),
    submittedAt: isoDateTime,
    answers: hotelFormRevisionAnswers,
    photoPermission: hotelReviewPhotoPermission,
    mobileChecked: z.boolean(),
    contributors: z.array(hotelInfoRequestSubmissionContributor),
    corrections: z.array(hotelInfoRequestCorrectionView),
    /** The files the revision lists, by id (D-197 §3). */
    files: z.array(hotelInfoRequestSubmissionFile),
  })
  .strict();
export type HotelInfoRequestSubmissionView = z.infer<typeof hotelInfoRequestSubmissionView>;
