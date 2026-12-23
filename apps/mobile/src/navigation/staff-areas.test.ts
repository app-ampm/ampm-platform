import type { MeResponse, PrincipalType, StaffRoleCode } from "@ampm/core";
import { STAFF_ROLE_CODES } from "@ampm/policy";

import {
  activeStaffArea,
  activeStaffPage,
  hasStaffArea,
  otherStaffAreas,
  phoneAreasFor,
  STAFF_HOME,
  staffAreasFor,
} from "./staff-areas";

type Signed = Pick<MeResponse, "principal" | "roles" | "customCapabilities" | "features">;

function signedIn(
  type: PrincipalType,
  roles: StaffRoleCode[],
  customCapabilities: string[] = [],
): Signed {
  return {
    principal: {
      type,
      userId: "018f0000-0000-7000-8000-00000000cafe",
      name: "Test Person",
      email: "person@example.com",
      phone: null,
      status: "active",
      lastLoginAt: null,
    },
    roles,
    customCapabilities,
  };
}

/** The areas past Home, which every staff member has (asserted on its own below). */
const areaKeys = (me: Signed) =>
  staffAreasFor(me)
    .map((area) => area.key)
    .filter((key) => key !== "home");

describe("staffAreasFor", () => {
  it("shows Sales the leads", () => {
    expect(areaKeys(signedIn("staff", ["SM"]))).toContain("leads");
  });

  it("shows the hotel team the enquiries", () => {
    expect(areaKeys(signedIn("staff", ["HT"]))).toContain("enquiries");
  });

  it.each(STAFF_ROLE_CODES)("gives %s the settings", (role) => {
    expect(areaKeys(signedIn("staff", [role]))).toContain("settings");
  });

  it("keeps the lists about every client from a role limited to its own weddings (D-266)", () => {
    // The server refuses both to a Project Manager until weddings have such lists of their own.
    const manager = signedIn("staff", ["PM"]);
    expect(areaKeys(manager)).not.toContain("enquiries");
    const leads = staffAreasFor(manager).find((area) => area.key === "leads");
    expect(leads?.pages?.map((page) => page.href)).toEqual(["/leads"]);
    const sales = staffAreasFor(signedIn("staff", ["SM"])).find((area) => area.key === "leads");
    expect(sales?.pages?.map((page) => page.href)).toEqual(["/leads", "/leads/accounts"]);
  });

  it("leaves out the areas a role does not grant", () => {
    // Creative reads neither leads nor enquiries (permission-matrix §5).
    expect(areaKeys(signedIn("staff", ["CD"]))).toEqual(["chat", "settings"]);
  });

  it("adds up the areas of every role held, in the menu's order", () => {
    expect(areaKeys(signedIn("staff", ["CD", "FA"]))).toEqual([
      "chat",
      "enquiries",
      "finance",
      "settings",
    ]);
  });

  it.each(["SA", "SM", "FA"] as const)(
    "gives %s Finance & Reports, whose subscription report they may run (§5.16)",
    (role) => {
      expect(areaKeys(signedIn("staff", [role]))).toContain("finance");
    },
  );

  it.each(["SA", "SM", "HT", "PM", "RG", "HL", "CD", "VC", "FA"] as const)(
    "gives %s the live chat console, as TW-98 lists them (D-223)",
    (role) => {
      expect(areaKeys(signedIn("staff", [role]))).toContain("chat");
    },
  );

  it.each(["HT", "PM", "CD", "VC", "RG", "HL"] as const)(
    "keeps Finance & Reports from %s, who may not run the report",
    (role) => {
      expect(areaKeys(signedIn("staff", [role]))).not.toContain("finance");
    },
  );

  it("shows a client none", () => {
    expect(staffAreasFor(signedIn("client", []))).toEqual([]);
  });
});

describe("a staff member whose rights come from a custom role (D-164)", () => {
  /** "Sales assistant": the reproduction's custom role, minus its writes. */
  const SALES_ASSISTANT = [
    "crm.leads.read:all",
    "consultancy.enquiries.read:all",
    "reports.subscription_status_payment_history.read:all",
  ];

  it("sees the areas the custom role grants, with no system role at all", () => {
    expect(areaKeys(signedIn("staff", [], SALES_ASSISTANT))).toEqual([
      "enquiries",
      "leads",
      "finance",
      "settings",
    ]);
  });

  it("grants a capability's area", () => {
    expect(hasStaffArea(signedIn("staff", [], ["crm.leads.read:all"]), "leads")).toBe(true);
    // The field notes' trial had a menu entry of its own until the tasks took it (D-319).
    const notes = {
      ...signedIn("staff", [], ["tasks.incidents.read:all"]),
      features: ["weddings"],
    };
    expect(hasStaffArea(notes, "tasks")).toBe(false);
  });

  it("adds the custom role's areas to a system role's", () => {
    expect(areaKeys(signedIn("staff", ["CD"], ["crm.leads.read:all"]))).toEqual([
      "chat",
      "leads",
      "settings",
    ]);
  });

  it("ignores a capability the catalogue does not know, as the API does (fail-closed)", () => {
    expect(
      areaKeys(signedIn("staff", [], ["crm.leads.read:everything", "nope.not.real:all"])),
    ).toEqual(["settings"]);
  });

  it("gives a client none, whatever the response carries", () => {
    expect(staffAreasFor(signedIn("client", [], SALES_ASSISTANT))).toEqual([]);
  });
});

describe("the pages inside an area", () => {
  const pagesOf = (roles: Parameters<typeof signedIn>[1], key: string) =>
    staffAreasFor(signedIn("staff", roles))
      .find((area) => area.key === key)
      ?.pages?.map((page) => page.label);

  it("lists only what the role opens", () => {
    expect(pagesOf(["SM"], "leads")).toEqual(["Leads", "Client accounts"]);
    // Sales runs the report but does not read the ledger; Finance reads it but not the funnel.
    expect(pagesOf(["SM"], "finance")).toEqual(["Payments", "Where leads come from"]);
    expect(pagesOf(["FA"], "finance")).toEqual(["Payments", "Check against the bank"]);
  });

  it("has the calendar under Home for whoever opens weddings, once they are on (D-341)", () => {
    const homeOf = (roles: StaffRoleCode[], features: string[]) =>
      staffAreasFor({ ...signedIn("staff", roles), features })
        .find((area) => area.key === "home")
        ?.pages?.map((page) => page.label);
    expect(homeOf(["PM"], ["weddings"])).toEqual(["Today", "Calendar"]);
    // One page would only say the area's name again.
    expect(homeOf(["PM"], [])).toEqual([]);
    expect(activeStaffArea("/home/calendar")?.key).toBe("home");
    expect(activeStaffPage("/home/calendar")).toBe("/home/calendar");
  });

  it("has the weddings' payments in Finance once weddings are on (D-325)", () => {
    const pagesWith = (features: string[]) =>
      staffAreasFor({ ...signedIn("staff", ["FA"]), features })
        .find((area) => area.key === "finance")
        ?.pages?.map((page) => page.label);
    expect(pagesWith(["weddings"])).toEqual([
      "Payments",
      "Wedding payments",
      "Check against the bank",
    ]);
    expect(pagesWith([])).toEqual(["Payments", "Check against the bank"]);
  });

  it("keeps the admin pages for whoever runs the platform", () => {
    expect(pagesOf(["SM"], "settings")).toEqual(["Your account", "Notifications"]);
    expect(pagesOf(["SA"], "settings")).toEqual(expect.arrayContaining(["People", "History"]));
  });
});

describe("a phone's five tabs", () => {
  it("takes the first four areas and More, and leaves the rest to More", () => {
    const { tabs, inMore } = phoneAreasFor(signedIn("staff", ["SA"]));
    expect(tabs.map((area) => area.key)).toEqual([
      "home",
      "chat",
      "enquiries",
      "leads",
      "settings",
    ]);
    expect(inMore.map((area) => area.key)).toEqual(["hotels", "finance"]);
  });

  it("leaves nothing over for a role with few areas", () => {
    expect(phoneAreasFor(signedIn("staff", ["CD"])).inMore).toEqual([]);
  });
});

describe("activeStaffArea", () => {
  it("finds the area from the path, detail screens included", () => {
    expect(activeStaffArea("/leads")?.key).toBe("leads");
    expect(activeStaffArea("/leads/018f0000-0000-7000-8000-0000000000a1")?.key).toBe("leads");
    expect(activeStaffArea("/enquiries/abc")?.key).toBe("enquiries");
    expect(activeStaffArea("/tasks/018f0000-0000-7000-8000-0000000000a1")?.key).toBe("tasks");
    expect(activeStaffArea("/finance")?.key).toBe("finance");
    expect(activeStaffArea("/account")?.key).toBe("settings");
    // The admin console's pages are Settings; a page can live under another area's address.
    expect(activeStaffArea("/admin/users/7")?.key).toBe("settings");
    expect(activeStaffArea("/leads/funnel")?.key).toBe("finance");
    expect(activeStaffArea("/leads/saved-hotels")?.key).toBe("hotels");
  });

  it("finds the page inside the area", () => {
    expect(activeStaffPage("/leads")).toBe("/leads");
    expect(activeStaffPage("/leads/accounts/7")).toBe("/leads/accounts");
    expect(activeStaffPage("/hotels-admin/7/rates")).toBe("/hotels-admin");
    expect(activeStaffPage("/admin/roles")).toBe("/admin/roles");
    expect(activeStaffPage("/admin")).toBeUndefined();
    expect(activeStaffPage("/chat/7")).toBeUndefined();
  });

  it("finds none outside the workspace", () => {
    expect(activeStaffArea("/portal")).toBeUndefined();
    expect(activeStaffArea("/leadership")).toBeUndefined();
    expect(activeStaffArea("/")).toBeUndefined();
  });
});

describe("the Weddings, Vendors and Tasks areas, behind their switch (D-306, D-319, D-329)", () => {
  const on = (roles: StaffRoleCode[]): Signed => ({
    ...signedIn("staff", roles),
    features: ["weddings"],
  });

  it.each(["weddings", "vendors", "tasks"] as const)(
    "keeps %s from everyone while the switch is off, and does not name it as missing either",
    (area) => {
      for (const role of STAFF_ROLE_CODES) {
        const me = signedIn("staff", [role]);
        expect(areaKeys(me)).not.toContain(area);
        expect(otherStaffAreas(me).map(({ key }) => key)).not.toContain(area);
      }
    },
  );

  it.each(STAFF_ROLE_CODES)("gives %s the tasks, since anyone may be asked to do one", (role) => {
    expect(areaKeys(on([role]))).toContain("tasks");
  });

  it("follows Hotels for every role that reads weddings, with New wedding for those who make them", () => {
    expect(areaKeys(on(["SA"]))).toEqual([
      "chat",
      "enquiries",
      "leads",
      "hotels",
      "weddings",
      "vendors",
      "tasks",
      "finance",
      "settings",
    ]);
    const pagesOf = (role: StaffRoleCode) =>
      staffAreasFor(on([role]))
        .find((area) => area.key === "weddings")
        ?.pages?.map((page) => page.label);
    for (const role of ["SA", "SM", "PM"] as const) {
      expect(pagesOf(role)).toEqual(["All weddings", "New wedding", "Requests"]);
    }
    // The Hotel team's requests are those about a hotel (D-321).
    for (const role of ["HT", "CD", "VC", "RG", "HL", "FA"] as const) {
      expect(pagesOf(role)).toEqual(["All weddings", "Requests"]);
    }
  });

  it("lists the vendors to every role that reads them, and what vendors do to those who keep them", () => {
    const vendorPages = (role: StaffRoleCode) =>
      staffAreasFor(on([role]))
        .find((area) => area.key === "vendors")
        ?.pages?.map((page) => page.label);
    for (const role of ["SA", "VC"] as const) {
      expect(vendorPages(role)).toEqual(["All vendors", "What vendors do"]);
    }
    for (const role of ["SM", "FA", "PM", "CD", "HL"] as const) {
      expect(vendorPages(role)).toEqual(["All vendors"]);
    }
    for (const role of ["HT", "RG"] as const) expect(vendorPages(role)).toBeUndefined();
  });

  it("opens the enquiries to a Project Manager, whose list is of their own weddings", () => {
    const manager = on(["PM"]);
    expect(areaKeys(manager)).toContain("enquiries");
    // The client accounts have no such list yet.
    const leads = staffAreasFor(manager).find((area) => area.key === "leads");
    expect(leads?.pages?.map((page) => page.href)).toEqual(["/leads"]);
    // Creative reads no enquiry at all, with or without weddings.
    expect(areaKeys(on(["CD"]))).not.toContain("enquiries");
  });

  it("puts both beside Home on the phone of someone who works on their own weddings (Team-Weddings, Team-Tasks)", () => {
    const tabs = (role: StaffRoleCode) => phoneAreasFor(on([role])).tabs.map((area) => area.key);
    expect(tabs("PM")).toEqual(["home", "weddings", "tasks", "chat", "settings"]);
    expect(tabs("RG").slice(0, 3)).toEqual(["home", "weddings", "tasks"]);
    // The vendors are the Vendor Coordinator's own work; the others find them under More.
    expect(tabs("VC")).toEqual(["home", "weddings", "vendors", "tasks", "settings"]);
    expect(tabs("SA")).toEqual(["home", "chat", "enquiries", "leads", "settings"]);
  });

  it("answers for its own addresses", () => {
    expect(activeStaffArea("/weddings/018f0000-0000-7000-8000-0000000000a1")?.key).toBe("weddings");
    expect(activeStaffPage("/weddings/new")).toBe("/weddings/new");
    expect(activeStaffArea("/vendors/018f0000-0000-7000-8000-0000000000d1/photos")?.key).toBe(
      "vendors",
    );
    expect(activeStaffPage("/vendors/categories")).toBe("/vendors/categories");
    expect(activeStaffPage("/weddings/requests/018f0000-0000-7000-8000-0000000000c1")).toBe(
      "/weddings/requests",
    );
  });
});

describe("the staff home (TW-01, D-233)", () => {
  it("is every staff member's first area, whatever their roles, and where sign-in lands", () => {
    for (const roles of [["SM"], ["FA"], ["CD"], []] as const) {
      expect(staffAreasFor(signedIn("staff", [...roles]))[0]?.key).toBe("home");
    }
    expect(STAFF_HOME).toBe("/home");
    expect(activeStaffArea("/home")?.key).toBe("home");
  });
});
