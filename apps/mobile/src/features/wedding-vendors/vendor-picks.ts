import type {
  VendorAvailabilityStatus,
  VendorListItem,
  VendorOptionItem,
  WeddingProjectStaffView,
} from "@ampm/core";

import { vendorPlace, vendorStatusWords } from "@/features/vendors/vendors.format";

import { isGone } from "./vendor-options.format";

/* Which of AMPM's vendors can be added to a wedding, and what is said of each while choosing (D-330). */

/** What the vendors are looked for, and offered, for. */
export interface OfferedWork {
  readonly categoryId: string;
  /** Null for the whole wedding. */
  readonly functionId: string | null;
}

/** AMPM still puts it on a wedding. */
export const isOnOffer = ({ status }: Pick<VendorListItem, "status">): boolean =>
  status !== "inactive" && status !== "blacklisted";

/** The vendors the wedding has for this work already, and hasn't let go. */
export const offeredAlready = (
  options: readonly VendorOptionItem[],
  { categoryId, functionId }: OfferedWork,
): ReadonlySet<string> =>
  new Set(
    options
      .filter((option) => !isGone(option) && option.category.id === categoryId)
      .filter((option) => (option.function?.id ?? null) === functionId)
      .map(({ vendor }) => vendor.id),
  );

/** The day of the function they are for, or the days of the wedding. */
export function daysNeeded(
  wedding: Pick<WeddingProjectStaffView, "dateFrom" | "dateTo">,
  functionDate: string | undefined,
): { readonly from: string; readonly to: string } {
  return functionDate
    ? { from: functionDate, to: functionDate }
    : { from: wedding.dateFrom, to: wedding.dateTo };
}

const SAID_OF_DAYS: Readonly<Record<VendorAvailabilityStatus, string>> = {
  available: "Free on those days",
  tentative: "Held for somebody on those days",
  booked: "Booked on those days",
  unavailable: "Away on those days",
};

/** What it said of the days it is needed; null for who may not read that. */
function daysText(vendor: VendorListItem): string | null {
  if (!("availability" in vendor)) return null;
  const { availability } = vendor;
  if (availability === null) return "Not asked about those days";
  const said = SAID_OF_DAYS[availability.status];
  return availability.isStale ? `${said}, but ask again` : said;
}

/**
 * What stands under a vendor to pick: whether AMPM goes to it first, where it is, and whether it is free.
 *
 * @example
 * pickDetail(frames, false); // "First choice. Udaipur. Booked on those days"
 */
export function pickDetail(vendor: VendorListItem, isOffered: boolean): string {
  if (isOffered) return "Offered for this already";
  return [
    vendor.status === "preferred" ? vendorStatusWords(vendor.status).label : null,
    vendorPlace(vendor),
    daysText(vendor),
  ]
    .filter((part) => part !== null)
    .join(". ");
}
