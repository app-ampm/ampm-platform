import type { MeResponse, PrincipalType, StaffRoleCode } from "@ampm/core";
import { STAFF_ROLE_CODES } from "@ampm/policy";

import { activeStaffArea, hasStaffArea, STAFF_HOME, staffAreasFor } from "./staff-areas";
import { showsTrialScreens } from "./trial-screens";

jest.mock("./trial-screens", () => ({ showsTrialScreens: jest.fn(() => true) }));

type Signed = Pick<MeResponse, "principal" | "roles" | "customCapabilities">;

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

  it("shows Creative the Tasks area in development, and not in a production build (D-247)", () => {
    expect(areaKeys(signedIn("staff", ["CD"]))).toContain("tasks");
    jest.mocked(showsTrialScreens).mockReturnValueOnce(false);
    expect(hasStaffArea(signedIn("staff", ["CD"]), "tasks")).toBe(false);
  });

  it("shows the hotel team the enquiries", () => {
    expect(areaKeys(signedIn("staff", ["HT"]))).toContain("enquiries");
  });

  it.each(STAFF_ROLE_CODES)("gives %s the settings", (role) => {
    expect(areaKeys(signedIn("staff", [role]))).toContain("settings");
  });

  it.each(["SA", "PM", "CD", "VC", "RG", "HL"] as const)(
    "gives %s the tasks, whose field notes read as incidents",
    (role) => {
      expect(areaKeys(signedIn("staff", [role]))).toContain("tasks");
    },
  );

  it.each(["SM", "HT", "FA"] as const)("keeps the tasks from %s, which the API refuses", (role) => {
    expect(areaKeys(signedIn("staff", [role]))).not.toContain("tasks");
  });

  it("leaves out the areas a role does not grant", () => {
    // Creative reads neither leads nor enquiries (permission-matrix §5).
    expect(areaKeys(signedIn("staff", ["CD"]))).toEqual(["chat", "tasks", "settings"]);
  });

  it("adds up the areas of every role held, in the rail's order", () => {
    expect(areaKeys(signedIn("staff", ["CD", "FA"]))).toEqual([
      "enquiries",
      "chat",
      "tasks",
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
      "leads",
      "enquiries",
      "finance",
      "settings",
    ]);
  });

  it("grants a capability's area", () => {
    expect(hasStaffArea(signedIn("staff", [], ["tasks.incidents.read:all"]), "tasks")).toBe(true);
  });

  it("adds the custom role's areas to a system role's", () => {
    expect(areaKeys(signedIn("staff", ["CD"], ["crm.leads.read:all"]))).toEqual([
      "leads",
      "chat",
      "tasks",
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

describe("activeStaffArea", () => {
  it("finds the area from the path, detail screens included", () => {
    expect(activeStaffArea("/leads")?.key).toBe("leads");
    expect(activeStaffArea("/leads/018f0000-0000-7000-8000-0000000000a1")?.key).toBe("leads");
    expect(activeStaffArea("/enquiries/abc")?.key).toBe("enquiries");
    expect(activeStaffArea("/field-notes")?.key).toBe("tasks");
    expect(activeStaffArea("/finance")?.key).toBe("finance");
    expect(activeStaffArea("/account")?.key).toBe("settings");
  });

  it("finds none outside the workspace", () => {
    expect(activeStaffArea("/portal")).toBeUndefined();
    expect(activeStaffArea("/leadership")).toBeUndefined();
    expect(activeStaffArea("/")).toBeUndefined();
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
