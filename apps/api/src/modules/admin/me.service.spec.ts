import { resolveClientEntitlements } from "@ampm/policy";
import { describe, expect, it } from "vitest";

import { requestContext } from "../../common/request-context.js";
import type {
  ClientPrincipal,
  DemoPrincipal,
  StaffPrincipal,
} from "../../policy/principal.types.js";
import type { ConfigService } from "./config/config.service.js";
import { MeService } from "./me.service.js";

/** The service with these switches set in `feature.flags`. */
const serviceWith = (flags: Record<string, boolean> = {}) =>
  new MeService({ get: async () => flags } as unknown as ConfigService);

const onHold = resolveClientEntitlements({
  isDemo: false,
  suspended: false,
  subscription: "none",
  hotelAssistanceAgreement: false,
  project: "on_hold",
});

const client: ClientPrincipal = {
  type: "client",
  userId: "0192f3a0-7d3e-7b1a-9c2f-000000000002",
  name: "Meera",
  email: "client@example.com",
  phone: null,
  status: "active",
  lastLoginAt: null,
  memberships: [],
  entitlements: onHold,
};

const demo: DemoPrincipal = { ...client, type: "demo" };

const staff: StaffPrincipal = {
  type: "staff",
  userId: "0192f3a0-7d3e-7b1a-9c2f-000000000003",
  name: "Cyra",
  email: "cyra@example.com",
  phone: null,
  status: "active",
  lastLoginAt: null,
  memberships: [],
  roles: [],
  customRoles: [{ key: "custom_sales_assistant", name: "Sales assistant" }],
  customCapabilities: ["crm.leads.read:all", "crm.leads.update:all"],
};

describe("MeService", () => {
  it("D-306, D-307, D-316: tells the team, a client and a demo which switched parts are on, and never a name the app has nothing for", async () => {
    const flags = { weddings: true, somethingElse: true };
    expect((await serviceWith(flags).view(staff)).features).toEqual(["weddings"]);
    expect((await serviceWith({ weddings: false }).view(staff)).features).toEqual([]);
    expect((await serviceWith().view(staff)).features).toEqual([]);
    expect((await serviceWith(flags).view(client)).features).toEqual(["weddings"]);
    expect((await serviceWith().view(client)).features).toEqual([]);
    expect((await serviceWith(flags).view(demo)).features).toEqual(["weddings"]);
  });

  it("D-353: tells of the guest list only while weddings are on too", async () => {
    const both = serviceWith({ weddings: true, guests: true });
    expect((await both.view(staff)).features).toEqual(["weddings", "guests"]);
    expect((await serviceWith({ guests: true }).view(staff)).features).toEqual([]);
    expect((await serviceWith({ weddings: true }).view(staff)).features).toEqual(["weddings"]);
  });

  it("tells the team alone of its new look, and only Super Admins while they try it", async () => {
    const admin: StaffPrincipal = { ...staff, roles: ["SA", "SM"] };
    const sales: StaffPrincipal = { ...staff, roles: ["SM"] };
    const trial = serviceWith({ team_look_trial: true });
    expect((await trial.view(admin)).features).toEqual(["team_look"]);
    expect((await trial.view(sales)).features).toEqual([]);
    expect((await trial.view(staff)).features).toEqual([]);
    const everyone = serviceWith({ team_look: true, team_look_trial: true, weddings: true });
    expect((await everyone.view(admin)).features).toEqual(["weddings", "team_look"]);
    expect((await everyone.view(sales)).features).toEqual(["weddings", "team_look"]);
    expect((await everyone.view(client)).features).toEqual(["weddings"]);
    expect((await everyone.view(demo)).features).toEqual(["weddings"]);
    const off = serviceWith({ team_look: false, team_look_trial: false });
    expect((await off.view(admin)).features).toEqual([]);
  });

  it("D-164: hands a staff member's custom roles and capabilities to the app, so it gates as the server does", async () => {
    const me = await serviceWith().view(staff);
    expect(me.roles).toEqual([]);
    expect(me.customRoles).toEqual([{ key: "custom_sales_assistant", name: "Sales assistant" }]);
    expect(me.customCapabilities).toEqual(["crm.leads.read:all", "crm.leads.update:all"]);
  });

  it("D-164: gives a client no custom roles or capabilities", async () => {
    const me = await serviceWith().view(client);
    expect(me.customRoles).toEqual([]);
    expect(me.customCapabilities).toEqual([]);
  });

  it("permission-matrix §3 line 100: /me tells an on-hold member what is read-only and how far it reaches", async () => {
    const { entitlements } = await serviceWith().view(client);
    expect(entitlements.readOnlyModules).toContain("wedding_workspace");
    expect(entitlements.readOnlyModules).not.toContain("support");
    expect(entitlements.hotelReach).toEqual(["project_hotels"]);
    expect(entitlements.financeReach).toEqual([]);
    expect(entitlements).toEqual({
      modules: onHold.modules,
      readOnlyModules: onHold.readOnlyModules,
      hotelReach: onHold.hotelReach,
      financeReach: onHold.financeReach,
      requestTypes: onHold.requestTypes,
    });
  });

  describe("the welcome of a new colleague (D-476)", () => {
    const newcomer: StaffPrincipal = { ...staff, isNewHere: true };
    const asked = (principal: StaffPrincipal | ClientPrincipal, takesNewFields = true) =>
      requestContext.run(
        { requestId: "me", ip: null, principal: null, access: null, takesNewFields },
        () => serviceWith().view(principal),
      );

    it("tells whoever has not put it away yet, and nobody else", async () => {
      expect((await asked(newcomer)).needsWelcome).toBe(true);
      expect(await asked(staff)).not.toHaveProperty("needsWelcome");
      expect(await asked(client)).not.toHaveProperty("needsWelcome");
    });

    it("is kept from the apps of before D-462, which fail on a field they don't know", async () => {
      expect(await asked(newcomer, false)).not.toHaveProperty("needsWelcome");
    });
  });
});
