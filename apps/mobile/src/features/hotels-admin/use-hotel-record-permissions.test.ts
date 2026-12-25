import { staffAccessFor } from "@ampm/api-client";
import type { StaffRoleCode } from "@ampm/core";

import { staffMeFixture } from "../accounts/accounts.test-utils";
import {
  hotelRecordPermissionsFor,
  type HotelRecordPermissions,
} from "./use-hotel-record-permissions";

const permissionsOf = (role: StaffRoleCode) =>
  hotelRecordPermissionsFor(staffAccessFor(staffMeFixture([role])));

/** Whether any of it changes something. */
function changesAnything(can: HotelRecordPermissions): boolean {
  const lists = [can.places, can.contacts, can.rates, can.photos];
  return (
    [can.canAddHotel, can.canImport, can.canEditHotel, can.canCheckRates].includes(true) ||
    lists.some((list) => list.canCreate || list.canUpdate || list.canDelete)
  );
}

describe("hotelRecordPermissionsFor (permission-matrix §5.3)", () => {
  it.each<StaffRoleCode>(["SA", "HT"])("lets %s keep every part of a hotel", (role) => {
    const every = { canCreate: true, canUpdate: true, canDelete: true };
    expect(permissionsOf(role)).toEqual({
      canAddHotel: true,
      canImport: true,
      canEditHotel: true,
      places: every,
      contacts: every,
      rates: every,
      photos: every,
      canReadRates: true,
      canReadPhotos: true,
      canCheckRates: true,
    });
  });

  it.each<StaffRoleCode>(["SM", "PM", "CD", "VC", "RG", "HL", "FA"])(
    "leaves %s, who only reads hotels, with nothing to change",
    (role) => expect(changesAnything(permissionsOf(role))).toBe(false),
  );

  it("opens rates and photos to who reads them", () => {
    expect(permissionsOf("FA")).toMatchObject({ canReadRates: true, canReadPhotos: false });
    expect(permissionsOf("CD")).toMatchObject({ canReadRates: false, canReadPhotos: true });
    expect(permissionsOf("PM")).toMatchObject({ canReadRates: true, canReadPhotos: true });
  });

  it("D-164: follows a custom role's own grants, one at a time", () => {
    const custom = hotelRecordPermissionsFor(
      staffAccessFor({
        ...staffMeFixture([]),
        customCapabilities: ["hotels.hotel_contacts.update:all"],
      }),
    );
    expect(custom.contacts).toEqual({ canCreate: false, canUpdate: true, canDelete: false });
    expect(custom.places.canUpdate).toBe(false);
  });
});
