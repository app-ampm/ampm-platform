import type { VendorListItem, VendorWorkSummary } from "@ampm/core";

/* Whose papers AMPM has to look at (D-361): a vendor with a wedding ahead whose contract for it is not signed. */

type Work = ReadonlyMap<string, VendorWorkSummary>;

/** How many a phone shows first. */
export const PAPERS_FIRST = 4;

const nextDay = (work: VendorWorkSummary | undefined): string | null =>
  work?.next && work.next.contract !== "signed" ? work.next.date : null;

/**
 * The vendors whose next wedding has no signed contract yet, the soonest first.
 *
 *   papersToLookAt(vendors.items, work); // the four to ring about their papers
 */
export function papersToLookAt(
  vendors: readonly VendorListItem[],
  work: Work,
): readonly VendorListItem[] {
  return vendors
    .flatMap((vendor) => {
      const day = nextDay(work.get(vendor.id));
      return day === null ? [] : [{ vendor, day }];
    })
    .sort((one, other) => one.day.localeCompare(other.day))
    .slice(0, PAPERS_FIRST)
    .map(({ vendor }) => vendor);
}
