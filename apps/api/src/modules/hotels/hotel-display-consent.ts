import type { HotelReviewPhotoPermission } from "@ampm/core";

/*
 * How staff read a submitter's answer to 7.5, the permission to show what the hotel sent (plan §9.3): one
 * rule for the review's chip and the merge's showable photos, so a withdrawn Yes never reads as a Yes on
 * either. The consent row is kept when it is withdrawn (append-only, D-190 §1); its `withdrawnAt` is the
 * withdrawal.
 */

/** A display consent as staff read it: its Yes or No, and when it was taken back, if it was. */
export interface DisplayConsent {
  readonly granted: boolean;
  readonly withdrawnAt: Date | null;
}

/**
 * Whether the consent lets the revision's photos be shown to clients: a Yes not taken back.
 *
 * @example
 * permitsDisplay({ granted: true, withdrawnAt: null }); // true
 * permitsDisplay({ granted: true, withdrawnAt: new Date() }); // false
 */
export function permitsDisplay(consent: DisplayConsent | null | undefined): boolean {
  return consent?.granted === true && consent.withdrawnAt === null;
}

/**
 * The newest consent as the review's chip reads it: `none` without one, `no` for a No, `withdrawn` for a
 * Yes taken back.
 *
 * @example
 * reviewPhotoPermission({ granted: true, withdrawnAt: new Date() }); // "withdrawn"
 */
export function reviewPhotoPermission(consent: DisplayConsent | null): HotelReviewPhotoPermission {
  if (consent === null) return "none";
  if (!consent.granted) return "no";
  return consent.withdrawnAt === null ? "yes" : "withdrawn";
}
