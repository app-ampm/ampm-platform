import { useStaffAccess, type StaffAccess } from "@ampm/api-client";

import { importableKinds } from "./hotel-import.kinds";

/** What a person may do with the rows of one of a hotel's lists. */
export interface HotelRowPermissions {
  readonly canCreate: boolean;
  readonly canUpdate: boolean;
  readonly canDelete: boolean;
}

/** What the signed-in staff member may open and change of a hotel (permission-matrix §5.3). */
export interface HotelRecordPermissions {
  readonly canAddHotel: boolean;
  readonly canImport: boolean;
  /** The hotel's own form. */
  readonly canEditHotel: boolean;
  /** Its rooms and venues, one grant for both. */
  readonly places: HotelRowPermissions;
  readonly contacts: HotelRowPermissions;
  readonly rates: HotelRowPermissions;
  readonly photos: HotelRowPermissions;
  readonly canReadRates: boolean;
  readonly canReadPhotos: boolean;
  /** Mark a season as checked, which shows its prices to clients. */
  readonly canCheckRates: boolean;
}

function rowsOf(access: StaffAccess, resource: string): HotelRowPermissions {
  return {
    canCreate: access.can(`hotels.${resource}.create`),
    canUpdate: access.can(`hotels.${resource}.update`),
    canDelete: access.can(`hotels.${resource}.delete`),
  };
}

/**
 * The permissions for a staff member's access, decided by @ampm/policy as the API's guard decides them,
 * a custom role's grants included (D-164). Sales, the project manager and the rest reach a hotel from a
 * client or a wedding and read it; the Hotel team and the Super Admin keep it.
 *
 * @example
 * hotelRecordPermissionsFor(staffAccessFor(me)).canEditHotel; // SM: false
 */
export function hotelRecordPermissionsFor(access: StaffAccess): HotelRecordPermissions {
  return {
    canAddHotel: access.can("hotels.hotel_profiles_client_fields.create"),
    canImport: importableKinds(access).length > 0,
    canEditHotel: access.can("hotels.hotel_profiles_client_fields.update"),
    places: rowsOf(access, "room_categories_venues"),
    contacts: rowsOf(access, "hotel_contacts"),
    rates: rowsOf(access, "rate_cards_rate_items"),
    photos: rowsOf(access, "hotel_media_rights_status"),
    canReadRates: access.can("hotels.rate_cards_rate_items.read"),
    canReadPhotos: access.can("hotels.hotel_media_rights_status.read"),
    canCheckRates: access.can("hotels.verifications.create"),
  };
}

/**
 * The signed-in staff member's permissions on a hotel; none until `/me` answers. The UI hides what a role
 * may not do; the server stays the real gate.
 */
export function useHotelRecordPermissions(): HotelRecordPermissions {
  return hotelRecordPermissionsFor(useStaffAccess());
}
