import type { HotelInfoRequestStatus } from "@ampm/core";

/*
 * Which staff-review moves a request's status allows (plan §4.6, TW-100), each only where the API would
 * accept it (use-hotel-info-request-actions.ts). The server stays the real gate; the screen only hides a
 * move the status forbids, so a stale screen never offers one the API would refuse with a 409.
 */

/** The review moves that stand as their own buttons on the review screen. */
export interface ReviewMoves {
  /** Claim for review: submitted → in_review, recording you as the reviewer. */
  readonly claim: boolean;
  /** Release the claim: in_review → submitted. */
  readonly release: boolean;
  /** Send back with a note the hotel reads: submitted | in_review → changes_requested. */
  readonly requestChanges: boolean;
  /** Reject with an internal reason: submitted | in_review → rejected. */
  readonly reject: boolean;
  /** Reopen a merged request so the hotel can revise it: merged → changes_requested. */
  readonly reopen: boolean;
}

/**
 * Which review moves a status allows.
 *
 * @example
 * reviewActionsFor("submitted").claim; // true
 * reviewActionsFor("merged").reopen; // true
 */
export function reviewActionsFor(status: HotelInfoRequestStatus): ReviewMoves {
  const underReview = status === "submitted" || status === "in_review";
  return {
    claim: status === "submitted",
    release: status === "in_review",
    requestChanges: underReview,
    reject: underReview,
    reopen: status === "merged",
  };
}

/**
 * Whether a contributor can be removed: the request is still open to its people, not closed (the API
 * returns 409 when it is closed). On the review screen the contributors come with a submission, so a
 * submitted, in-review or changes-requested request.
 *
 * @example
 * canRemoveContributor("submitted"); // true
 * canRemoveContributor("merged"); // false
 */
export function canRemoveContributor(status: HotelInfoRequestStatus): boolean {
  return status === "submitted" || status === "in_review" || status === "changes_requested";
}

/**
 * Whether a request has a submission to read: it has been submitted at least once. The review screen reads
 * it, and the inbox opens that screen for these statuses; an open or revoked request has none.
 *
 * @example
 * hasSubmission("submitted"); // true
 * hasSubmission("open"); // false
 */
export function hasSubmission(status: HotelInfoRequestStatus): boolean {
  return (
    status === "submitted" ||
    status === "in_review" ||
    status === "changes_requested" ||
    status === "merged" ||
    status === "rejected"
  );
}

/**
 * How far a form is on its way into the hotels: with the hotel, to read, being read, in the list, and past the last of
 * them once it is there. Null for one that was turned down or stopped.
 *
 * @example
 * reviewStep("in_review"); // 2
 */
export function reviewStep(status: HotelInfoRequestStatus): number | null {
  switch (status) {
    case "open":
    case "changes_requested":
      return 0;
    case "submitted":
      return 1;
    case "in_review":
      return 2;
    case "merged":
      return 4;
    case "rejected":
    case "revoked":
      return null;
  }
}
