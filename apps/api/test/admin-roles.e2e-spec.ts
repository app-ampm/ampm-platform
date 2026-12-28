import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const EMAIL = "role-admin-e2e@example.com";
const SUBJECT = "local:role-admin-e2e";

/**
 * The Super-Admin role administration surface end to end (D-036, slice 6a): create a custom role from
 * the catalog, assign it, the holder enforces exactly it, and the guardrails hold. The e2e env sets
 * DYNAMIC_ROLES=true.
 */
describe("Admin roles (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;

  async function removeFixtures(): Promise<void> {
    const user = await prisma.user.findFirst({ where: { email: EMAIL } });
    if (user) {
      await prisma.session.deleteMany({ where: { userId: user.id } });
      await prisma.userRole.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
    const roles = await prisma.role.findMany({
      where: { roleKey: { startsWith: "custom_" } },
      select: { id: true },
    });
    for (const role of roles) {
      await prisma.userRole.deleteMany({ where: { roleId: role.id } });
      await prisma.roleGrant.deleteMany({ where: { roleId: role.id } });
      await prisma.role.delete({ where: { id: role.id } });
    }
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    await prisma.user.create({
      data: {
        userType: "staff",
        name: "Rhea Role",
        email: EMAIL,
        status: "active",
        identitySubject: SUBJECT,
      },
    });
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const sa = async () => `Bearer ${await mint("local:admin")}`;

  it("creates a custom role, assigns it, and the holder enforces exactly it", async () => {
    const admin = await sa();

    const created = await http()
      .post("/admin/roles")
      .set("authorization", admin)
      .send({ name: "Place editor", capabilityIds: ["hotels.destinations.update:all"] })
      .expect(201);
    const roleId: string = created.body.data.id;
    expect(created.body.data.capabilities.map((c: { id: string }) => c.id)).toEqual([
      "hotels.destinations.update:all",
    ]);

    const user = await prisma.user.findFirstOrThrow({ where: { email: EMAIL } });
    await http()
      .post(`/admin/users/${user.id}/roles`)
      .set("authorization", admin)
      .send({ roleId })
      .expect(201);

    // The holder (no system role) can now write a destination, and nothing else.
    const place = await prisma.destination.findFirstOrThrow({ where: { deletedAt: null } });
    const holder = `Bearer ${await mint(SUBJECT)}`;
    await http()
      .patch(`/hotels-admin/destinations/${place.id}`)
      .set("authorization", holder)
      .send({ name: place.name })
      .expect(200);
    await http()
      .get("/projects-admin/weddings/0192f3a0-7d3e-7b1a-9c2f-0000000000ff")
      .set("authorization", holder)
      .expect(404);

    // Deleting the role removes the capability on the holder's next request.
    await http().delete(`/admin/roles/${roleId}`).set("authorization", admin).expect(200);
    await http()
      .patch(`/hotels-admin/destinations/${place.id}`)
      .set("authorization", `Bearer ${await mint(SUBJECT)}`)
      .send({ name: place.name })
      .expect(404);
  });

  it("gives a role a capability the catalog gained after this database was set up", async () => {
    // As on a server set up some releases ago: the code knows the capability, its table does not.
    const capabilityKey = "creative.approvals.read:all";
    await prisma.grantableCapability.deleteMany({ where: { capabilityKey } });
    const capabilityIds = [capabilityKey, "hotels.destinations.update:all"];

    const made = await http()
      .post("/admin/roles")
      .set("authorization", await sa())
      .send({ name: "Reads approvals", capabilityIds })
      .expect(201);
    const held = made.body.data.capabilities.map((c: { id: string }) => c.id);
    expect(held.sort()).toEqual([...capabilityIds].sort());
  });

  it("lists every assignable role (system first) with resolved capabilities", async () => {
    const admin = await sa();
    const made = await http()
      .post("/admin/roles")
      .set("authorization", admin)
      .send({ name: "Assignable view", capabilityIds: ["hotels.destinations.update:all"] })
      .expect(201);
    const customId: string = made.body.data.id;

    const res = await http().get("/admin/roles/assignable").set("authorization", admin).expect(200);
    const roles: Array<{
      id: string;
      roleKey: string;
      isSystem: boolean;
      capabilities: { id: string }[];
    }> = res.body.data;

    // The nine seeded system roles come back, and every system role precedes every custom one.
    expect(roles.filter((role) => role.isSystem).map((role) => role.roleKey)).toEqual(
      expect.arrayContaining(["super_admin", "sales", "finance"]),
    );
    expect(roles.findIndex((role) => !role.isSystem)).toBeGreaterThan(
      roles.map((role) => role.isSystem).lastIndexOf(true),
    );

    // A system role carries no stored grants; its capabilities resolve from the matrix catalog.
    const superAdmin = roles.find((role) => role.roleKey === "super_admin");
    expect(superAdmin?.capabilities.length ?? 0).toBeGreaterThan(0);

    // The custom role is listed with exactly its stored grant.
    const custom = roles.find((role) => role.id === customId);
    expect(custom?.capabilities.map((capability) => capability.id)).toEqual([
      "hotels.destinations.update:all",
    ]);
  });

  it("holds the guardrails: non-SA, escalation-locked, and system roles", async () => {
    const admin = await sa();

    // Both halves of "denial is absence". A staff role that may read the role catalogue
    // (admin.roles.read reaches every staff role) but not create one can see the surface, so the
    // refusal is a 403, not a 404.
    await http()
      .post("/admin/roles")
      .set("authorization", `Bearer ${await mint("local:pm")}`)
      .send({ name: "x", capabilityIds: [] })
      .expect(403);

    // A principal that cannot see roles at all (a client is not staff) gets the 404 of a missing
    // route: denial equals absence.
    await http()
      .post("/admin/roles")
      .set("authorization", `Bearer ${await mint("local:client")}`)
      .send({ name: "x", capabilityIds: [] })
      .expect(404);

    // An escalation-locked capability cannot be granted to a custom role.
    const locked = ["admin.roles.update:all", "admin.configurations.update:all"];
    for (const id of [
      ...locked,
      "admin.audit_log.read:all",
      "vendors.vendor_bank_details.read:all",
    ]) {
      await http()
        .post("/admin/roles")
        .set("authorization", admin)
        .send({ name: "Escalator", capabilityIds: [id] })
        .expect(403);
    }

    // A system role cannot be edited.
    const system = await prisma.role.findFirstOrThrow({ where: { roleKey: "super_admin" } });
    await http()
      .patch(`/admin/roles/${system.id}`)
      .set("authorization", admin)
      .send({ name: "Renamed" })
      .expect(409);

    // The escalation-lock also holds on the update path: a custom role cannot be patched into one.
    const made = await http()
      .post("/admin/roles")
      .set("authorization", admin)
      .send({ name: "To escalate", capabilityIds: ["hotels.destinations.update:all"] })
      .expect(201);
    await http()
      .patch(`/admin/roles/${made.body.data.id}`)
      .set("authorization", admin)
      .send({ capabilityIds: ["admin.roles.update:all"] })
      .expect(403);
  });
});
