import { can } from "@ampm/policy";

import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";

/** RESTRICTED-CONTACT: who AMPM rings at a vendor. */
export const VENDOR_CONTACTS = "vendors.vendor_contacts";
/** RESTRICTED-NOTES: what the team thinks of a vendor. */
export const VENDOR_NOTES = "vendors.vendor_internal_rating_notes";
/** RESTRICTED-BANK: the paper that says where a vendor is paid. */
export const VENDOR_BANK_DETAILS = "vendors.vendor_bank_details";
/** INTERNAL, and not for every reader of the profiles: when a vendor is free. */
export const VENDOR_AVAILABILITY = "vendors.vendor_availability";
export const VENDOR_PROFILES = "vendors.vendor_profiles_client_fields";
/** The vendors of a wedding, and what its family says of each. */
export const VENDOR_ASSIGNMENTS = "vendors.vendor_assignments_client_decisions";

/** What a principal reads of a vendor in the list, beyond what every reader of the profiles gets. */
export interface VendorAudience {
  readonly rating: boolean;
  readonly availability: boolean;
}

/**
 * The parts of the vendor list a principal's grants reach, a custom role's included. A grant scoped to the
 * person's weddings reaches none here, as the list names no wedding: a Project Manager reads the notes of a vendor
 * on a wedding of theirs, not everybody's.
 *
 * @example
 * vendorAudienceOf(principal); // SA, VC: both; PM: { rating: false, availability: true }; SM, CD, HL, FA: neither
 */
export function vendorAudienceOf(principal: Principal): VendorAudience {
  const caller = toPolicyPrincipal(principal);
  return {
    rating: can(caller, `${VENDOR_NOTES}.read`),
    availability: can(caller, `${VENDOR_AVAILABILITY}.read`),
  };
}
