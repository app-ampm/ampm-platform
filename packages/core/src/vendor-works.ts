import { indiaDay } from "./dates";
import type { VendorAssignmentStatus } from "./schemas/vendor-options";

/*
 * The vendors of a wedding taken together by what they are for (D-330, D-333): a family chooses one of those it was
 * sent for the same work, so whether it still has to answer is a question about the work, not about one vendor.
 */

/** What a vendor was offered for: one kind of work, of one function or of the whole wedding. */
export interface VendorWork {
  readonly category: { readonly id: string };
  readonly function: { readonly id: string } | null;
}

/**
 * The same text for two vendors offered for the same work.
 *
 * @example
 * vendorWorkKey(photographer) === vendorWorkKey(another); // both for the whole wedding's photographs
 */
export function vendorWorkKey({ category, function: event }: VendorWork): string {
  return `${category.id}/${event?.id ?? ""}`;
}

/** What says whether a family still has to answer about a vendor. */
export interface VendorAsked extends VendorWork {
  readonly status: VendorAssignmentStatus;
  readonly presentedAt: string | null;
  readonly remindedAt: string | null;
}

const OPEN: readonly VendorAssignmentStatus[] = ["option", "shortlisted"];
const GONE: readonly VendorAssignmentStatus[] = ["cancelled", "declined"];

/**
 * The vendors a family was sent and has still to choose from: those it has not turned down, for a work none is
 * chosen for yet.
 *
 * @example
 * vendorsUndecided(options).length; // 3
 */
export function vendorsUndecided<T extends VendorAsked>(options: readonly T[]): T[] {
  const settled = new Set(
    options
      .filter(({ status }) => !OPEN.includes(status) && !GONE.includes(status))
      .map(vendorWorkKey),
  );
  return options.filter(
    (option) =>
      option.presentedAt !== null &&
      OPEN.includes(option.status) &&
      !settled.has(vendorWorkKey(option)),
  );
}

/**
 * Those of them AMPM may remind the family of now: once a day at most, and never on the day it was sent (as for an
 * approval, D-318).
 *
 * @example
 * vendorsToRemindOf(options, new Date()).length > 0; // whether "Remind them" does anything
 */
export function vendorsToRemindOf<T extends VendorAsked>(options: readonly T[], now: Date): T[] {
  const today = indiaDay(now);
  return vendorsUndecided(options).filter(({ presentedAt, remindedAt }) => {
    const last = remindedAt ?? presentedAt;
    return last !== null && indiaDay(new Date(last)) < today;
  });
}
