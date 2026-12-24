import type { VendorAvailabilityAnswer, VendorListItem, VendorProfile } from "@ampm/core";

import type { VendorAudience } from "./vendor-audience.js";
import type { VendorListRow, VendorProfileRow, VendorSummaryRow } from "./vendors.repository.js";

/*
 * A vendor as each of the team reads it (AC-08.5, D-328). The return types are the strict models of @ampm/core, so
 * a part the reader may not see is absent, never null.
 */

function summaryOf(row: VendorSummaryRow) {
  const { id, name, status, primaryCategory, baseCity, serviceArea } = row;
  const otherCategories = row.otherCategories.map(({ category }) => category);
  return { id, name, status, primaryCategory, otherCategories, baseCity, serviceArea };
}

/**
 * One vendor of the list. `coverUrl` is a link to the first picture a family may see of it. `answer` is what they said of the days the list was asked about, null when nobody has
 * asked them, and undefined when the list was asked about none.
 */
export function toVendorListItem(
  row: VendorListRow,
  { rating }: Pick<VendorAudience, "rating">,
  coverUrl: string | null,
  answer: VendorAvailabilityAnswer | null | undefined,
): VendorListItem {
  const summary = { ...summaryOf(row), coverUrl };
  const { internalRating } = row;
  if (answer === undefined) return rating ? { ...summary, internalRating } : summary;
  if (!rating) return { ...summary, availability: answer };
  return { ...summary, internalRating, availability: answer };
}

export function toVendorProfile(row: VendorProfileRow): VendorProfile {
  const { descriptionClient, website, instagramHandle, gstin, onboardedAt, updatedAt } = row;
  return {
    ...summaryOf(row),
    descriptionClient,
    website,
    instagramHandle,
    gstin,
    onboardedAt: onboardedAt?.toISOString() ?? null,
    updatedAt: updatedAt.toISOString(),
  };
}
