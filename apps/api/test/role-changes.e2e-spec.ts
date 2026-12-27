import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const SA = "local:admin";
const PM = "local:pm";
const HOLDER = "local:e2e-role-change";

/**
 * AC-12.7: who may change what somebody may do. A Project Manager can't make themself a Super Admin, or anything else;
 * a Super Admin's change is in the audit log with their name on it, and ends the person's sessions, so what they had
 * open stops at its next request and the new role starts with a fresh sign-in.
 */
describe("Changing somebody's role (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let holderId: string;
  let since: Date;

  async function removeFixtures(): Promise<void> {
    const user = await prisma.user.findFirst({ where: { identitySubject: HOLDER } });
    if (!user) return;
    await prisma.session.deleteMany({ where: { userId: user.id } });
    await prisma.userRole.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  }

  beforeAll(async () => {
    since = new Date();
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    const holder = await prisma.user.create({
      data: {
        userType: "staff",
        name: "Rohan Role",
        email: "e2e-role-change@example.com",
        status: "active",
        identitySubject: HOLDER,
      },
    });
    holderId = holder.id;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const roleId = async (roleKey: string) =>
    (await prisma.role.findUniqueOrThrow({ where: { roleKey } })).id;
  const userId = async (identitySubject: string) =>
    (await prisma.user.findFirstOrThrow({ where: { identitySubject } })).id;
  const call = async (
    subject: string,
    method: "get" | "post" | "delete",
    path: string,
    body?: object,
  ) => {
    const token = await mint(subject);
    const asked = request(app.getHttpServer())
      [method](path)
      .set("authorization", `Bearer ${token}`);
    return body ? asked.send(body) : asked;
  };

  it("AC-12.7: lets no Project Manager give a role, to themself or to anybody", async () => {
    const pm = await userId(PM);
    const roleOf = { userId: pm, role: { roleKey: "super_admin" } };
    for (const someone of [pm, holderId]) {
      const body = { roleId: await roleId("super_admin") };
      expect((await call(PM, "post", `/admin/users/${someone}/roles`, body)).status).toBe(403);
    }
    const own = await roleId("project_manager");
    expect((await call(PM, "delete", `/admin/users/${pm}/roles/${own}`)).status).toBe(403);
    expect(await prisma.userRole.count({ where: roleOf })).toBe(0);
    expect(await prisma.userRole.count({ where: { userId: holderId } })).toBe(0);
  });

  it("AC-12.7, AC-17.5: writes a Super Admin's change down and ends the person's sessions", async () => {
    const token = await mint(HOLDER);
    const me = () =>
      request(app.getHttpServer()).get("/me").set("authorization", `Bearer ${token}`);
    expect((await me()).status).toBe(200);

    const sales = await roleId("sales");
    const path = `/admin/users/${holderId}/roles`;
    expect((await call(SA, "post", path, { roleId: sales })).status).toBe(201);
    expect((await me()).status).toBe(401);
    const revoked = await prisma.session.findMany({ where: { userId: holderId } });
    expect(revoked.map(({ revokedReason }) => revokedReason)).toEqual(["role_changed"]);

    expect((await call(SA, "delete", `${path}/${sales}`)).status).toBe(200);
    const events = await prisma.auditEvent.findMany({
      where: { entityType: "user_role", entityId: holderId, occurredAt: { gte: since } },
      orderBy: { occurredAt: "asc" },
    });
    const by = await userId(SA);
    expect(events.map(({ action, actorUserId }) => ({ action, actorUserId }))).toEqual([
      { action: "create", actorUserId: by },
      { action: "delete", actorUserId: by },
    ]);
    expect(events[0]?.afterJson).toEqual({ roleId: sales });
    expect(events[1]?.beforeJson).toEqual({ roleId: sales });
  });
});
