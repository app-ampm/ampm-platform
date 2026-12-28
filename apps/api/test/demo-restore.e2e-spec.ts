import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { DEMO_USER, upsertDemoAccount, upsertDemoUser } from "../src/modules/demo/demo-baseline.js";
import { DemoRestoreService } from "../src/modules/demo/demo-restore.service.js";
import { restoreSampleWedding, SAMPLE_WEDDING } from "../src/modules/demo/sample-wedding.js";
import { startApi } from "./start-api.js";
import { makeTestWedding, removeTestWeddings } from "./wedding-fixtures.js";

/** The wedding both users are put on. */
const TEST_PROJECT = "0192f3a0-7d3e-7b1a-9c2f-0000000000e1";
const TAG = "E2E-DemoRestore";

/**
 * The nightly demo-restore end to end (feature 5.5). The centerpiece is the scoping-safety test: for
 * EVERY table the reset clears, a non-demo row sits beside a demo row, proving the guard only ever
 * removes demo rows — a reset that forgot its scope would wipe real staff/client data irreversibly.
 * Plus idempotency, the recorded `job_runs` outcome, and atomic rollback. Modelled on sessions.e2e-spec.ts.
 */
describe("Demo restore (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let service: DemoRestoreService;

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    service = app.get(DemoRestoreService);
    await removeTestWeddings(prisma, TAG);
    await makeTestWedding(prisma, { id: TEST_PROJECT, name: TAG });
  });

  afterEach(async () => {
    // Clear each test user's dependents (and the demo account's), remove the test users, and put the
    // canonical demo account back for the next test and the seed. The demo user is reseeded, not deleted.
    const testUsers = await prisma.user.findMany({
      where: { identitySubject: { in: ["local:scope-staff", "local:squatter", "local:demo2"] } },
      select: { id: true },
    });
    const ids = [...testUsers.map((user) => user.id), DEMO_USER.id];
    const where = { userId: { in: ids } };
    await prisma.session.deleteMany({ where });
    await prisma.authToken.deleteMany({ where });
    await prisma.userRole.deleteMany({ where });
    await prisma.projectMember.deleteMany({ where });
    await prisma.notificationPreference.deleteMany({ where });
    await prisma.user.deleteMany({ where: { id: { in: testUsers.map((user) => user.id) } } });
    await upsertDemoUser(prisma);
    // Re-link the demo account to the demo user: the rollback test deletes DEMO_USER, which SET NULLs
    // the account's primary_contact and the self contact's user_id (both ON DELETE SET NULL), so later
    // e2e files would otherwise inherit a demo account whose contact no longer resolves the demo user.
    await upsertDemoAccount(prisma);
    await restoreSampleWedding(prisma, new Date());
  });

  afterAll(async () => {
    await removeTestWeddings(prisma, TAG);
    await app.close();
  });

  /** A row in each of the five tables the reset clears, tagged so assertions and cleanup can find them. */
  async function seedScopedRows(userId: string, roleId: string, tag: string): Promise<void> {
    await prisma.session.create({
      data: {
        userId,
        tokenId: tag,
        idleTimeoutMinutes: 720,
        lastSeenAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    await prisma.authToken.create({
      data: {
        userId,
        purpose: "invite",
        tokenHash: `${tag}-hash`,
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    });
    await prisma.userRole.create({ data: { userId, roleId } });
    await prisma.projectMember.create({
      data: { projectId: TEST_PROJECT, userId, projectRole: "staff", status: "active" },
    });
    await prisma.notificationPreference.create({
      data: { userId, eventType: "demo.scope.test", channel: "email", enabled: true },
    });
  }

  it("clears demo rows and spares non-demo rows in every scoped table (scoping safety)", async () => {
    const role = await prisma.role.findFirstOrThrow();
    // A non-demo (staff) user with a row in every table the reset clears; the guard must spare them all.
    const staff = await prisma.user.create({
      data: {
        userType: "staff",
        name: "Scope Staff",
        email: "demo-e2e-staff@example.com",
        identitySubject: "local:scope-staff",
        status: "active",
      },
    });
    await seedScopedRows(staff.id, role.id, "demo-e2e-staff");
    // The canonical demo user with a row in every table; every one must be cleared.
    await seedScopedRows(DEMO_USER.id, role.id, "demo-e2e-demo");

    const outcome = await service.restore("scope-safety");

    // Every non-demo row survives.
    expect(await prisma.user.findUnique({ where: { id: staff.id } })).not.toBeNull();
    expect(
      await prisma.session.findUnique({ where: { tokenId: "demo-e2e-staff" } }),
    ).not.toBeNull();
    expect(await prisma.authToken.count({ where: { userId: staff.id } })).toBe(1);
    expect(await prisma.userRole.count({ where: { userId: staff.id } })).toBe(1);
    expect(await prisma.projectMember.count({ where: { userId: staff.id } })).toBe(1);
    expect(await prisma.notificationPreference.count({ where: { userId: staff.id } })).toBe(1);

    // Every demo row was cleared, and the demo account is back at baseline.
    expect(await prisma.session.findUnique({ where: { tokenId: "demo-e2e-demo" } })).toBeNull();
    expect(await prisma.authToken.count({ where: { userId: DEMO_USER.id } })).toBe(0);
    expect(await prisma.userRole.count({ where: { userId: DEMO_USER.id } })).toBe(0);
    expect(await prisma.projectMember.count({ where: { userId: DEMO_USER.id } })).toBe(0);
    expect(await prisma.notificationPreference.count({ where: { userId: DEMO_USER.id } })).toBe(0);
    const restored = await prisma.user.findUniqueOrThrow({ where: { id: DEMO_USER.id } });
    expect(restored.userType).toBe("demo");
    expect(restored.email).toBe(DEMO_USER.email);
    // The reset cleared the demo user's five rows (one per scoped table).
    expect(outcome.tables[0]?.deleted).toBeGreaterThanOrEqual(5);
  });

  it("is idempotent — a second restore reaches the same state", async () => {
    await service.restore("idem-a");
    const first = await prisma.user.findUniqueOrThrow({ where: { id: DEMO_USER.id } });
    await service.restore("idem-b");
    const second = await prisma.user.findUniqueOrThrow({ where: { id: DEMO_USER.id } });
    expect(second.id).toBe(first.id);
    expect(second.email).toBe(DEMO_USER.email);
    expect(second.phone).toBeNull();
    // One seeded demo login, whatever demo logins Sales granted elsewhere in the suite (D-205).
    expect(await prisma.user.count({ where: { userType: "demo", createdBy: null } })).toBe(1);
  });

  it("spares a demo login Sales granted to a prospect (D-205)", async () => {
    const staff = await prisma.user.findFirstOrThrow({ where: { userType: "staff" } });
    const granted = await prisma.user.create({
      data: {
        userType: "demo",
        name: "Granted Prospect",
        email: "demo-e2e-granted@demo.ampm.invalid",
        identitySubject: "local:demo-granted",
        status: "active",
        createdBy: staff.id,
      },
    });
    await prisma.session.create({
      data: {
        userId: granted.id,
        tokenId: "demo-e2e-granted",
        idleTimeoutMinutes: 43200,
        lastSeenAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    try {
      await service.restore("granted-1");
      expect(
        await prisma.session.findUnique({ where: { tokenId: "demo-e2e-granted" } }),
      ).not.toBeNull();
    } finally {
      await prisma.session.deleteMany({ where: { userId: granted.id } });
      await prisma.user.delete({ where: { id: granted.id } });
    }
  });

  it("records the run outcome on a job_runs row", async () => {
    await service.restore("outcome-1");
    // The newest: a run is kept, those of earlier runs of this suite among them.
    const run = await prisma.jobRun.findFirst({
      where: { idempotencyKey: "outcome-1" },
      orderBy: { startedAt: "desc" },
    });
    expect(run?.jobName).toBe("demo.restore");
    expect(run?.status).toBe("succeeded");
    expect(run?.finishedAt).not.toBeNull();
    expect(run?.detailJson).toEqual([
      { table: "users", deleted: expect.any(Number), inserted: 1 },
      { table: "wedding_projects", deleted: expect.any(Number), inserted: expect.any(Number) },
    ]);
  });

  it("rolls back the whole reset when the baseline write fails (atomic)", async () => {
    // Free the demo account's unique email and squat it, so the baseline upsert's create path fails.
    await prisma.session.deleteMany({ where: { userId: DEMO_USER.id } });
    // A `demo` lead activity (user_id is ON DELETE RESTRICT) would block this hard delete; clear any.
    await prisma.leadActivity.deleteMany({ where: { userId: DEMO_USER.id } });
    // They lead the sample wedding on paper (D-316).
    await removeTestWeddings(prisma, SAMPLE_WEDDING.name);
    await prisma.user.delete({ where: { id: DEMO_USER.id } });
    await prisma.user.create({
      data: {
        userType: "staff",
        name: "Squatter",
        email: DEMO_USER.email,
        identitySubject: "local:squatter",
        status: "active",
      },
    });
    // A demo user with a session, so the reset clears a row before it fails on the upsert.
    const demo2 = await prisma.user.create({
      data: {
        userType: "demo",
        name: "Demo Two",
        email: "demo-e2e-two@example.com",
        identitySubject: "local:demo2",
        status: "active",
      },
    });
    await prisma.session.create({
      data: {
        userId: demo2.id,
        tokenId: "demo-e2e-rollback",
        idleTimeoutMinutes: 43200,
        lastSeenAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    await expect(service.restore("rollback-1")).rejects.toThrow();

    // The transaction rolled back: the demo session the reset had deleted is back.
    expect(
      await prisma.session.findUnique({ where: { tokenId: "demo-e2e-rollback" } }),
    ).not.toBeNull();
    const run = await prisma.jobRun.findFirst({ where: { idempotencyKey: "rollback-1" } });
    expect(run?.status).toBe("failed");
    expect(run?.error).toBeTruthy();
  });
});
