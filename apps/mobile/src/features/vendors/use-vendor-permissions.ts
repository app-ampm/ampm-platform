import { isFeatureOn, staffPolicyPrincipal, useMe, useStaffAccess } from "@ampm/api-client";
import { WEDDINGS_FEATURE } from "@ampm/core";
import { canReadVendorWork } from "@ampm/policy";

const PROFILES = "vendors.vendor_profiles_client_fields";
const CONTACTS = "vendors.vendor_contacts";
const NOTES = "vendors.vendor_internal_rating_notes";
const BANK = "vendors.vendor_bank_details";
const DAYS = "vendors.vendor_availability";
const CATEGORIES = "vendors.vendor_categories";
const WEDDINGS = "vendors.vendor_assignments_client_decisions";
const QUOTES = "budget.vendor_quotes";
const MEDIA = "documents.media_assets";
/** Pictures of vendors: the Vendor Coordinator's grant of "Media assets" is for these alone (§5.14). */
const OF_VENDORS = { subjects: ["vendor"] } as const;

/** Whether the person reads one part of a vendor, and whether they write it. */
export interface PartPermission {
  readonly canRead: boolean;
  readonly canWrite: boolean;
}

export interface VendorPermissions {
  /** Known to be switched off with the weddings, so nobody has any; false until `/me` answers. */
  readonly isOff: boolean;
  readonly canCreate: boolean;
  readonly canEdit: boolean;
  readonly canRemove: boolean;
  /** Who to ring. */
  readonly contact: PartPermission;
  /** The rating and the notes. */
  readonly notes: PartPermission;
  /** The paper that says where they are paid. */
  readonly bank: PartPermission;
  /** When they are free. */
  readonly days: PartPermission;
  /** Pictures of their work, those no family sees yet among them. */
  readonly photos: PartPermission;
  readonly canEditCategories: boolean;
  /** The weddings a vendor was offered for, or those of them they work on. */
  readonly canReadWeddings: boolean;
  /** What each does over all of AMPM's weddings, and whether its contract is signed. */
  readonly canReadWork: boolean;
  /** What a vendor asked for them. */
  readonly canReadQuotes: boolean;
}

/**
 * What the person may do with AMPM's vendors (permission-matrix §5.8). Each private part has a permission of its
 * own, so a screen asks the server for a part only when `canRead` says so. Hiding one is a convenience; the server
 * decides.
 *
 *   const { canEdit, contact } = useVendorPermissions();
 */
export function useVendorPermissions(): VendorPermissions {
  const access = useStaffAccess();
  const me = useMe().data;
  const isOpen = isFeatureOn(me, WEDDINGS_FEATURE);
  const principal = me ? staffPolicyPrincipal(me) : null;
  const may = (key: string): boolean => isOpen && access.can(key);
  const part = (key: string): PartPermission => ({
    canRead: may(`${key}.read`),
    canWrite: may(`${key}.update`),
  });
  return {
    isOff: me !== undefined && !isOpen,
    canCreate: may(`${PROFILES}.create`),
    canEdit: may(`${PROFILES}.update`),
    canRemove: may(`${PROFILES}.delete`),
    contact: part(CONTACTS),
    notes: part(NOTES),
    bank: part(BANK),
    days: part(DAYS),
    photos: {
      canRead: isOpen && access.can(`${MEDIA}.read`, OF_VENDORS),
      canWrite: isOpen && access.can(`${MEDIA}.create`, OF_VENDORS),
    },
    canEditCategories: may(`${CATEGORIES}.update`),
    canReadWeddings: isOpen && access.holds(`${WEDDINGS}.read`),
    canReadWork: isOpen && principal !== null && canReadVendorWork(principal),
    canReadQuotes: isOpen && access.holds(`${QUOTES}.read`),
  };
}
