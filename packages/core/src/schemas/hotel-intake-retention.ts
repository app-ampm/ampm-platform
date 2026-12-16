import { z } from "zod";

import { isoDateTime, uuid } from "./common.js";
import { hotelInfoRequestStatus } from "./hotel-info-requests.js";

/*
 * The hotel form's retention clean-ups (Slice 14c, D-201; plan decision 20): the approved periods, and the
 * candidates the Super Admin approves. Nothing is deleted automatically: a candidate is only a proposal
 * until the Super Admin approves it (`closure.approve_retention_deletion_proposed.approve`).
 */

/**
 * The approved retention periods, in months (plan decision 20). A lawyer confirms the legal minimums for
 * logs before the first clean-up (HF-G2).
 */
export const HOTEL_INTAKE_RETENTION_MONTHS = {
  /** Code challenges' claims, IP addresses and user agents, and consents' IP addresses. */
  traces: 12,
  /** People on requests that expired unsubmitted, from the expiry. */
  expired_people: 12,
  /** People and files of rejected or revoked requests, from the rejection or revocation. */
  closed_requests: 12,
  /** Files a merge declined, from the merge. */
  declined_files: 12,
  /** Contributors on merged requests, masked, from the merge. */
  merged_contributors: 24,
} as const;

/** A kind of clean-up, each with its period and what approval does. */
export const hotelIntakeRetentionCategory = z.enum([
  "traces",
  "expired_people",
  "closed_requests",
  "declined_files",
  "merged_contributors",
]);
export type HotelIntakeRetentionCategory = z.infer<typeof hotelIntakeRetentionCategory>;

/** The most requests one approval reaches, and the most candidates one category lists. */
export const HOTEL_INTAKE_RETENTION_BATCH = 100;

/**
 * One request a clean-up would reach: why (its category and the date its period ran from) and what
 * approving it would clear: people masked, files purged, codes and consents with traces cleared.
 */
export const hotelIntakeRetentionCandidate = z.object({
  category: hotelIntakeRetentionCategory,
  requestId: uuid,
  reference: z.string(),
  hotelName: z.string(),
  status: hotelInfoRequestStatus,
  since: isoDateTime,
  people: z.number().int().nonnegative(),
  files: z.number().int().nonnegative(),
  traces: z.number().int().nonnegative(),
});
export type HotelIntakeRetentionCandidate = z.infer<typeof hotelIntakeRetentionCandidate>;

/** `GET /admin/hotel-intake/retention-candidates`: every category's candidates as of now, oldest first. */
export const hotelIntakeRetentionCandidates = z.object({
  asOf: isoDateTime,
  candidates: z.array(hotelIntakeRetentionCandidate),
});
export type HotelIntakeRetentionCandidates = z.infer<typeof hotelIntakeRetentionCandidates>;

/**
 * `POST /admin/hotel-intake/retention-candidates/approve`: the Super Admin's approval of one category's
 * clean-up for these requests, each checked again as it is applied.
 *
 * @example
 * hotelIntakeRetentionApproval.parse({ category: "traces", requestIds: [id] });
 */
export const hotelIntakeRetentionApproval = z
  .object({
    category: hotelIntakeRetentionCategory,
    requestIds: z
      .array(uuid)
      .min(1, "Choose at least one request")
      .max(HOTEL_INTAKE_RETENTION_BATCH, `Approve at most ${HOTEL_INTAKE_RETENTION_BATCH} at once`)
      .refine((ids) => new Set(ids).size === ids.length, { error: "A request is listed twice" }),
  })
  .strict();
export type HotelIntakeRetentionApproval = z.infer<typeof hotelIntakeRetentionApproval>;

/** What an approval did for one request: applied with its counts, or skipped (no longer a candidate). */
export const hotelIntakeRetentionApplied = z.object({
  requestId: uuid,
  outcome: z.enum(["applied", "skipped"]),
  people: z.number().int().nonnegative(),
  files: z.number().int().nonnegative(),
  traces: z.number().int().nonnegative(),
});
export type HotelIntakeRetentionApplied = z.infer<typeof hotelIntakeRetentionApplied>;

export const hotelIntakeRetentionResult = z.object({ items: z.array(hotelIntakeRetentionApplied) });
export type HotelIntakeRetentionResult = z.infer<typeof hotelIntakeRetentionResult>;
