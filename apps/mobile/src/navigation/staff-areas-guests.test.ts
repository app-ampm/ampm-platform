import type { MeResponse, StaffRoleCode } from "@ampm/core";
import { STAFF_ROLE_CODES } from "@ampm/policy";

import { staffMeFixture } from "@/features/accounts/accounts.test-utils";

import { otherStaffAreas, phoneAreasFor, staffAreasFor } from "./staff-areas";
import { activeStaffArea, activeStaffPage } from "./staff-routes";

const signedIn = (role: StaffRoleCode, features = ["weddings", "guests"]): MeResponse => ({
  ...staffMeFixture([role]),
  features,
});

/** The pages of a role's Guests; undefined where the role has none. */
const guestPages = (role: StaffRoleCode, features?: string[]) =>
  staffAreasFor(signedIn(role, features))
    .find((area) => area.key === "guests")
    ?.pages?.map((page) => page.label);

describe("Guests in the menu, behind a switch of its own (D-354, D-357)", () => {
  it("is nobody's while the switch is off, and is not named as missing either", () => {
    for (const role of STAFF_ROLE_CODES) {
      expect(guestPages(role, ["weddings"])).toBeUndefined();
      const missing = otherStaffAreas(signedIn(role, ["weddings"])).map(({ key }) => key);
      expect(missing).not.toContain("guests");
    }
  });

  it("follows Weddings for the four roles that read guests, with a way to add for those who keep them", () => {
    for (const role of ["SA", "PM", "RG"] as const) {
      expect(guestPages(role)).toEqual([
        "Guest list",
        "Find a guest",
        "Headcount",
        "Rooms",
        "Travel",
        "Arrivals",
        "Guest help",
        "Calls and links",
        "Add a household",
        "Import guests",
      ]);
    }
    expect(guestPages("HL")).toEqual([
      ...["Guest list", "Find a guest", "Headcount", "Rooms", "Travel", "Arrivals", "Guest help"],
    ]);
    for (const role of ["SM", "HT", "CD", "VC", "FA"] as const) {
      expect(guestPages(role)).toBeUndefined();
    }
    const keys = staffAreasFor(signedIn("SA")).map(({ key }) => key);
    expect(keys[keys.indexOf("weddings") + 1]).toBe("guests");
  });

  it("brings Reports to whoever may read how guests answered, once the switch is on (D-377)", () => {
    const reports = (role: StaffRoleCode, features?: string[]) =>
      staffAreasFor(signedIn(role, features))
        .find((area) => area.key === "finance")
        ?.pages?.map((page) => page.href);
    for (const role of ["RG", "HL"] as const) {
      expect(reports(role)).toEqual(["/finance/reports"]);
      expect(reports(role, ["weddings"])).toBeUndefined();
    }
    // Without a wedding to be on there is no guest to count.
    expect(reports("RG", ["guests"])).toBeUndefined();
    expect(reports("CD")).toBeUndefined();
  });

  it("is a tab on the RSVP team's phone alone, whose work it is", () => {
    const tabs = (role: StaffRoleCode) =>
      phoneAreasFor(signedIn(role)).tabs.map((area) => area.key);
    expect(tabs("RG")).toEqual(["home", "weddings", "guests", "tasks", "settings"]);
    expect(tabs("PM")).toEqual(["home", "weddings", "tasks", "chat", "settings"]);
    expect(phoneAreasFor(signedIn("HL")).inMore.map(({ key }) => key)).toContain("guests");
  });

  it("answers for its own addresses", () => {
    const household = "/guests/018f0000-0000-7000-8000-0000000000a1/7/edit";
    expect(activeStaffArea(household)?.key).toBe("guests");
    expect(activeStaffPage("/guests/new")).toBe("/guests/new");
    expect(activeStaffPage("/guests/import")).toBe("/guests/import");
    expect(activeStaffPage("/guests/headcount")).toBe("/guests/headcount");
    expect(activeStaffPage("/guests/rooms")).toBe("/guests/rooms");
    expect(activeStaffPage("/guests/travel")).toBe("/guests/travel");
    expect(activeStaffPage("/guests/links")).toBe("/guests/links");
    expect(activeStaffPage("/guests/help/a/b")).toBe("/guests/help");
  });
});
