import { SIGN_IN_ERRORS } from "@ampm/core";
import { decide } from "@ampm/policy";
import { describe, expect, it } from "vitest";

import type { AppLogger } from "../common/logger.service.js";
import { ownCaches } from "../common/shared-cache/testing.js";
import type { Env } from "../env.js";
import {
  PrincipalRepository,
  type PrincipalRecord,
  type StaffRoleRecord,
} from "./principal.repository.js";
import { PrincipalService } from "./principal.service.js";
import { toPolicyPrincipal } from "./principal.types.js";
import type { SubscriptionTerm } from "./subscription-state.js";
import type { WeddingState } from "./wedding-state.js";

class FakeRepository extends PrincipalRepository {
  touched: string[] = [];
  activeStaff(userIds?: readonly string[]): Promise<StaffRoleRecord[]> {
    const staff = this.records.filter(
      (r) =>
        r.userType === "staff" &&
        r.status === "active" &&
        (userIds === undefined || userIds.includes(r.id)),
    );
    return Promise.resolve(staff.map((r) => ({ id: r.id, name: r.name, roles: r.roles })));
  }
  constructor(
    private readonly records: PrincipalRecord[],
    private readonly caps: Readonly<Record<string, readonly string[]>> = {},
  ) {
    super();
  }
  findByIdentitySubject(subject: string): Promise<PrincipalRecord | null> {
    return Promise.resolve(this.records.find((r) => r.email === `${subject}@example.com`) ?? null);
  }
  findById(userId: string): Promise<PrincipalRecord | null> {
    return Promise.resolve(this.records.find((r) => r.id === userId) ?? null);
  }
  touchLastLogin(userId: string): Promise<void> {
    this.touched.push(userId);
    return Promise.resolve();
  }
  capabilityKeysForRoles(roleIds: readonly string[]): Promise<string[]> {
    const keys = new Set<string>();
    for (const id of roleIds) for (const key of this.caps[id] ?? []) keys.add(key);
    return Promise.resolve([...keys]);
  }
  accountSubscriptions(): Promise<SubscriptionTerm[]> {
    return Promise.resolve([]);
  }
  accountHasActiveHotelAgreement(): Promise<boolean> {
    return Promise.resolve(this.hotelAgreement);
  }
  accountSuspended(): Promise<boolean> {
    return Promise.resolve(this.suspended);
  }
  weddingStates(projectIds: readonly string[]): Promise<WeddingState[]> {
    return Promise.resolve(projectIds.flatMap((id) => this.weddings[id] ?? []));
  }
  hotelAgreement = false;
  suspended = false;
  weddings: Record<string, WeddingState> = {};
}

const env = (dynamicRoles: boolean): Env => ({ DYNAMIC_ROLES: dynamicRoles }) as unknown as Env;
const logger = { warn: () => undefined } as unknown as AppLogger;
const service = (repo: FakeRepository, dynamicRoles = false) =>
  new PrincipalService(repo, env(dynamicRoles), logger, ownCaches());

const identity = (subject: string) => ({
  subject,
  provider: "local" as const,
  tokenId: "jti-test",
  expiresAt: new Date("2026-11-30T00:00:00.000Z"),
  email: null,
  phone: null,
  browserMark: null,
});

const record = (overrides: Partial<PrincipalRecord>): PrincipalRecord => ({
  id: "0192f3a0-7d3e-7b1a-9c2f-000000000001",
  userType: "staff",
  name: "Asha",
  email: "admin@example.com",
  phone: null,
  status: "active",
  lastLoginAt: null,
  roles: [{ roleKey: "super_admin", roleId: "r-sa", name: "Super Admin", isSystem: true }],
  memberships: [],
  ...overrides,
});

describe("PrincipalService", () => {
  it("turns a staff record into a staff principal with role codes", async () => {
    const repo = new FakeRepository([record({})]);
    const principal = await service(repo).resolve(identity("admin"));
    expect(principal).toMatchObject({ type: "staff", roles: ["SA"] });
    expect(repo.touched).toHaveLength(1);
  });

  it("notes nothing for somebody who was here a moment ago", async () => {
    const repo = new FakeRepository([record({ lastLoginAt: new Date() })]);
    await service(repo).resolve(identity("admin"));
    expect(repo.touched).toEqual([]);
  });

  const member = {
    projectId: "0192f3a0-7d3e-7b1a-9c2f-0000000000a1",
    projectRole: "client_representative" as const,
    clientSide: "bride" as const,
    canViewFinance: true,
    canApprove: true,
    canReadIdentity: false,
  };
  const standing = (status: WeddingState["status"], clientAccessUntil: Date | null = null) => ({
    status,
    clientAccessUntil,
    archivedAt: null,
  });
  /** A client on one wedding, which the test moves about. */
  function representative() {
    const repo = new FakeRepository([
      record({ email: "client@example.com", userType: "client", roles: [], memberships: [member] }),
    ]);
    const svc = service(repo);
    const entitlements = async () => {
      const principal = await svc.resolve(identity("client"));
      if (principal.type !== "client") throw new Error("expected a client");
      return principal.entitlements;
    };
    return { repo, svc, entitlements };
  }

  it("D-307: gives a client what their wedding's status opens, from the request after it moves", async () => {
    const { repo, svc, entitlements } = representative();
    repo.weddings[member.projectId] = standing("planning");
    expect((await entitlements()).readOnlyModules).not.toContain("hotel_assistance");
    repo.weddings[member.projectId] = standing("on_hold");
    svc.invalidateEntitlements(record({}).id);
    const held = await entitlements();
    expect(held.modules).toContain("wedding_workspace");
    expect(held.readOnlyModules).toEqual(
      expect.arrayContaining(["wedding_workspace", "hotel_assistance", "saved_hotels"]),
    );
    expect(held.modules).not.toContain("live_chat");
  });

  it("D-307: opens nothing for a membership that names no wedding", async () => {
    expect((await representative().entitlements()).modules).toEqual([]);
  });

  it("D-307: does not keep a closed wedding's access past the end of its window", async () => {
    const { repo, entitlements } = representative();
    repo.weddings[member.projectId] = standing("closed", new Date(Date.now() + 40));
    expect((await entitlements()).modules).toContain("wedding_workspace");
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect((await entitlements()).modules).toEqual([]);
  });

  it("refuses a client whose account is suspended, with the contact message (D-215)", async () => {
    const repo = new FakeRepository([
      record({ email: "client@example.com", userType: "client", roles: [], memberships: [] }),
    ]);
    repo.suspended = true;
    await expect(service(repo).resolve(identity("client"))).rejects.toMatchObject({
      code: "unauthenticated",
      message: SIGN_IN_ERRORS.accountSuspended,
    });
  });

  it("refuses unknown subjects and inactive accounts", async () => {
    const repo = new FakeRepository([
      record({ email: "disabled@example.com", status: "disabled" }),
    ]);
    const svc = service(repo);
    await expect(svc.resolve(identity("nobody"))).rejects.toMatchObject({
      code: "unauthenticated",
    });
    await expect(svc.resolve(identity("disabled"))).rejects.toMatchObject({
      code: "unauthenticated",
    });
  });

  const customRecord = record({
    email: "custom@example.com",
    roles: [{ roleKey: "custom_cfg", roleId: "r-custom", name: "Config editor", isSystem: false }],
  });
  const caps = { "r-custom": ["hotels.destinations.update:all"] };

  it("drops a custom role when DYNAMIC_ROLES is off (the pre-flag behaviour)", async () => {
    const repo = new FakeRepository([customRecord], caps);
    const principal = await service(repo, false).resolve(identity("custom"));
    expect(principal).toMatchObject({
      type: "staff",
      roles: [],
      resolvedGrants: undefined,
      customRoles: [],
      customCapabilities: [],
    });
    expect(decide(toPolicyPrincipal(principal), "hotels.destinations.update").allowed).toBe(false);
  });

  it("resolves a custom role's capabilities into enforced grants when the flag is on", async () => {
    const repo = new FakeRepository([customRecord], caps);
    const principal = await service(repo, true).resolve(identity("custom"));
    expect(principal.type).toBe("staff");
    if (principal.type !== "staff") return;
    expect(principal.roles).toEqual([]);
    expect(principal.resolvedGrants?.has("hotels.destinations.update")).toBe(true);
    expect(decide(toPolicyPrincipal(principal), "hotels.destinations.update").allowed).toBe(true);
    // A capability the custom role was not granted stays denied.
    expect(decide(toPolicyPrincipal(principal), "admin.roles.update").allowed).toBe(false);
  });

  it("names the custom roles in effect and lists the capabilities that resolved, for /me (D-164)", async () => {
    // One stored id the catalogue does not know: it is dropped from the grants and from /me alike.
    const withStray = { "r-custom": ["hotels.destinations.update:all", "not.a.capability:all"] };
    const repo = new FakeRepository([customRecord], withStray);
    const principal = await service(repo, true).resolve(identity("custom"));
    if (principal.type !== "staff") throw new Error("expected staff");
    expect(principal.customRoles).toEqual([{ key: "custom_cfg", name: "Config editor" }]);
    expect(principal.customCapabilities).toEqual(["hotels.destinations.update:all"]);
  });

  it("gives nothing for a right that has stayed with the system roles since the role was made", async () => {
    const withLocked = {
      "r-custom": ["hotels.destinations.update:all", "admin.audit_log.read:all"],
    };
    const repo = new FakeRepository([customRecord], withLocked);
    const principal = await service(repo, true).resolve(identity("custom"));
    if (principal.type !== "staff") throw new Error("expected staff");
    expect(principal.customCapabilities).toEqual(["hotels.destinations.update:all"]);
    expect(decide(toPolicyPrincipal(principal), "admin.audit_log.read").allowed).toBe(false);
  });

  it("gives a staff member with only system roles no custom roles or capabilities", async () => {
    const principal = await service(new FakeRepository([record({})]), true).resolve(
      identity("admin"),
    );
    expect(principal).toMatchObject({ customRoles: [], customCapabilities: [] });
  });

  it("keeps the system roles while adding a custom role's grants", async () => {
    const mixed = record({
      email: "mixed@example.com",
      roles: [
        { roleKey: "sales", roleId: "r-sm", name: "Sales", isSystem: true },
        { roleKey: "custom_cfg", roleId: "r-custom", name: "Config editor", isSystem: false },
      ],
    });
    const principal = await service(new FakeRepository([mixed], caps), true).resolve(
      identity("mixed"),
    );
    if (principal.type !== "staff") throw new Error("expected staff");
    expect(principal.roles).toEqual(["SM"]);
    expect(principal.resolvedGrants?.has("hotels.destinations.update")).toBe(true);
  });

  it("does not grant a non-system role that reused a reserved key the matrix role's power", async () => {
    // isSystem=false, so even though the key matches a system code it resolves through its own grants.
    const impostor = record({
      email: "impostor@example.com",
      roles: [{ roleKey: "super_admin", roleId: "r-impostor", name: "Impostor", isSystem: false }],
    });
    const principal = await service(new FakeRepository([impostor], {}), true).resolve(
      identity("impostor"),
    );
    if (principal.type !== "staff") throw new Error("expected staff");
    expect(principal.roles).toEqual([]);
    expect(decide(toPolicyPrincipal(principal), "admin.roles.update").allowed).toBe(false);
  });
});

describe("PrincipalService.staffHolding", () => {
  const ENQUIRY_UPDATE = "consultancy.enquiries.update";
  const person = (n: number, name: string, roleKey: string, isSystem = true, extra = {}) =>
    record({
      id: `0192f3a0-7d3e-7b1a-9c2f-00000000010${n}`,
      name,
      email: `p${n}@example.com`,
      roles: [{ roleKey, roleId: `r-${roleKey}`, name: roleKey, isSystem }],
      ...extra,
    });
  const asha = person(1, "Asha Admin", "super_admin");
  const hema = person(2, "Hema Hotels", "hotel_team");
  const priya = person(3, "Priya Manager", "project_manager");
  const farah = person(4, "Farah Finance", "finance");
  const dev = person(5, "Dev Disabled", "hotel_team", true, { status: "disabled" as const });
  const rhea = person(6, "Rhea Client", "hotel_team", true, { userType: "client" as const });
  const cara = person(7, "Cara Custom", "custom_enquiries", false);
  const everyone = [asha, hema, priya, farah, dev, rhea, cara];
  const customCaps = { "r-custom_enquiries": ["consultancy.enquiries.update:all"] };

  it("lists the active staff whose roles reach every record, not a wedding-scoped grant", async () => {
    const found = await service(new FakeRepository(everyone, customCaps)).staffHolding(
      ENQUIRY_UPDATE,
    );
    expect(found).toEqual([
      { id: asha.id, name: "Asha Admin" },
      { id: hema.id, name: "Hema Hotels" },
    ]);
  });

  it("counts a custom role's all-records grant once DYNAMIC_ROLES is on", async () => {
    const found = await service(new FakeRepository(everyone, customCaps), true).staffHolding(
      ENQUIRY_UPDATE,
    );
    expect(found.map((m) => m.name)).toEqual(["Asha Admin", "Hema Hotels", "Cara Custom"]);
  });

  it("checks one candidate when given their id", async () => {
    const svc = service(new FakeRepository(everyone, customCaps));
    expect(await svc.staffHolding(ENQUIRY_UPDATE, [hema.id])).toEqual([
      { id: hema.id, name: "Hema Hotels" },
    ]);
    expect(await svc.staffHolding(ENQUIRY_UPDATE, [farah.id])).toEqual([]);
    expect(await svc.staffHolding(ENQUIRY_UPDATE, [dev.id])).toEqual([]);
  });

  it("counts a grant on their own weddings when asked who holds it anywhere (D-304)", async () => {
    const svc = service(new FakeRepository(everyone, customCaps));
    const leads = await svc.staffHoldingAnywhere("projects.wedding_projects.update");
    expect(leads.map((m) => m.name)).toEqual(["Asha Admin", "Priya Manager"]);
    expect(await svc.staffHoldingAnywhere("projects.wedding_projects.update", [hema.id])).toEqual(
      [],
    );
  });
});
