import { hotelRateItemType, type HotelRateItemType } from "./schemas/hotel-rates.js";
import type { EntitlementModule } from "./schemas/identity.js";
import type { BillingType, PlanType } from "./schemas/plans.js";

/*
 * Canonical display labels for enums shared across features (code.md reuse), framework-free so each app
 * and feature uses one copy. The hotel rate-item type is read by both the staff rate-card editor and the
 * consultancy proposal lines, so its label + order live here rather than in either feature; a percent
 * item's percentage is read by the client hotel screens and the staff Rate cards tab alike.
 */

const RATE_ITEM_TYPE_LABEL: Record<HotelRateItemType, string> = {
  room_rate: "Room rate",
  venue_rental: "Venue rental",
  per_plate_veg: "Per plate (veg)",
  per_plate_non_veg: "Per plate (non-veg)",
  wedding_package: "Wedding package",
  beverage_package: "Beverage package",
  service_charge: "Service charge",
  tax: "Tax",
  other: "Other",
};

/** The rate-item types in their canonical order, for a picker. */
export const RATE_ITEM_TYPES: readonly HotelRateItemType[] = hotelRateItemType.options;

/** A rate-item type as staff read it ("Room rate"). */
export function rateItemTypeLabel(type: HotelRateItemType): string {
  return RATE_ITEM_TYPE_LABEL[type];
}

/**
 * A `percent` rate item's amounts as its percentage ("18%", "18–20%"). Such an item holds the
 * percentage in hundredths (18% is 1800), the convention the Rates import writes (D-184) and the client
 * views and the staff Rate cards tab both read, so it is labelled here once. An upper bound equal to the
 * amount shows one value.
 *
 * @example
 * ratePercentLabel({ amount: { minor: 1800 }, amountMax: null }); // "18%"
 * ratePercentLabel({ amount: { minor: 1800 }, amountMax: { minor: 2000 } }); // "18–20%"
 */
export function ratePercentLabel(item: {
  readonly amount: { readonly minor: number };
  readonly amountMax: { readonly minor: number } | null;
}): string {
  const low = item.amount.minor / 100;
  const high = item.amountMax ? item.amountMax.minor / 100 : low;
  return high === low ? `${low}%` : `${low}–${high}%`;
}

const ENTITLEMENT_MODULE_LABEL: Record<EntitlementModule, string> = {
  hotel_discovery: "Hotel discovery",
  saved_hotels: "Saved hotels",
  hotel_assistance: "Hotel assistance",
  wedding_workspace: "Wedding workspace",
  client_finance: "Budget and invoices",
  guests_rsvp: "Guests and RSVP",
  menus: "Menus",
  support: "Support",
  live_chat: "Live chat",
};

/**
 * A module as a plan's inclusions name it ("Hotel discovery"): the client's plan cards, the public
 * plans page (PUB-07) and the Super Admin's plan editor (TW-92) all read this one copy.
 */
export function entitlementModuleLabel(module: EntitlementModule): string {
  return ENTITLEMENT_MODULE_LABEL[module];
}

const BILLING_TYPE_LABEL: Record<BillingType, string> = {
  one_time: "One-time",
  recurring: "Recurring",
};

/** A plan's billing ("One-time"). */
export function billingTypeLabel(billing: BillingType): string {
  return BILLING_TYPE_LABEL[billing];
}

const PLAN_TYPE_LABEL: Record<PlanType, string> = {
  hotel_discovery: "Hotel discovery",
  trial: "Trial",
  demo: "Demo",
  package: "Package",
};

/** A plan's type ("Package"). */
export function planTypeLabel(type: PlanType): string {
  return PLAN_TYPE_LABEL[type];
}
