import { WEDDINGS_FEATURE, type MeResponse } from "@ampm/core";
import { STAFF_ROLE_CODES } from "@ampm/policy";

import { RECORDED_ROLES, type RecordedMenu, type RecordedRole } from "./staff-menu-record.fixtures";
import { phoneAreasFor, staffAreasFor } from "./staff-areas";

type Signed = Pick<MeResponse, "principal" | "roles" | "customCapabilities" | "features">;

function signedInAs({ roles, customCapabilities = [] }: RecordedRole, features: string[]): Signed {
  return {
    principal: {
      type: "staff",
      userId: "018f0000-0000-7000-8000-00000000cafe",
      name: "Test Person",
      email: "person@example.com",
      phone: null,
      status: "active",
      lastLoginAt: null,
    },
    roles: [...roles],
    customCapabilities: [...customCapabilities],
    features,
  };
}

function menuOf(me: Signed): RecordedMenu {
  const areas = staffAreasFor(me).map(
    ({ key, href, pages = [] }) => [key, pages.map((page) => page.href).join(" ") || href] as const,
  );
  const { tabs, inMore } = phoneAreasFor(me);
  return {
    menu: Object.fromEntries(areas),
    tabs: tabs.map(({ key }) => key).join(" "),
    inMore: inMore.map(({ key }) => key).join(" "),
  };
}

describe("the menu of every role, as recorded before the new one", () => {
  it("has every role AMPM knows", () => {
    const alone = RECORDED_ROLES.filter(({ roles }) => roles.length === 1).map(
      ({ roles }) => roles[0],
    );
    expect(new Set(alone)).toEqual(new Set(STAFF_ROLE_CODES));
  });

  it.each(RECORDED_ROLES)("is the same for $who while weddings are off", (recorded) => {
    expect(menuOf(signedInAs(recorded, []))).toEqual(recorded.off);
  });

  it.each(RECORDED_ROLES)("is the same for $who once weddings are on", (recorded) => {
    expect(menuOf(signedInAs(recorded, [WEDDINGS_FEATURE]))).toEqual(recorded.on);
  });
});
