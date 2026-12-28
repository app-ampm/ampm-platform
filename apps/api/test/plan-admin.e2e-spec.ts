import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

/** Fixture plans share this key prefix, so cleanup is self-contained. */
const KEY = "e2e_plan_admin";

const PLAN = {
  planKey: `${KEY}_gold`,
  name: "E2E Gold",
  planType: "package",
  billingType: "one_time",
  price: { minor: 12_345_650, currency: "INR" },
  termDays: null,
  trialDays: null,
  isDemo: false,
  termsVersion: null,
  modules: [{ moduleKey: "hotel_discovery", accessLevel: "full" }],
};

/**
 * Plan administration end to end (TW-92, W3 slice 3e, D-219): the Super Admin creates a draft, cannot
 * publish it until a client could buy it knowingly, publishes it into the public catalogue, edits it and
 * retires it out again; Sales and Finance read; nobody else reaches it; every write is audited.
 */
describe("Plan administration (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;

  async function removeFixtures(): Promise<void> {
    const plans = await prisma.plan.findMany({
      where: { planKey: { startsWith: KEY } },
      select: { id: true },
    });
    const ids = plans.map((plan) => plan.id);
    await removeAuditEvents(prisma, { where: { entityType: "plan", entityId: { in: ids } } });
    await prisma.planModule.deleteMany({ where: { planId: { in: ids } } });
    await prisma.plan.deleteMany({ where: { id: { in: ids } } });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const bearer = async (subject: string) => `Bearer ${await mint(subject)}`;
  const catalogueKeys = async (): Promise<string[]> =>
    (await http().get("/crm/plans").expect(200)).body.data.items.map(
      (plan: { planKey: string }) => plan.planKey,
    );

  it("creates a draft, refuses to publish it half-made, then publishes, edits and retires it", async () => {
    const admin = await bearer("local:admin");
    const created = await http()
      .post("/crm/admin/plans")
      .set("authorization", admin)
      .send(PLAN)
      .expect(201);
    const id: string = created.body.data.id;
    expect(created.body.data).toMatchObject({
      status: "draft",
      price: PLAN.price,
      runningSubscriptions: 0,
    });
    await http().post("/crm/admin/plans").set("authorization", admin).send(PLAN).expect(409);

    const early = await http()
      .post(`/crm/admin/plans/${id}/publish`)
      .set("authorization", admin)
      .expect(409);
    expect(early.body.error.message).toContain("Set how many days the plan runs");
    expect(await catalogueKeys()).not.toContain(PLAN.planKey);

    const edit = {
      price: { minor: PLAN.price.minor + 150_000, currency: "INR" },
      termDays: 180,
      termsVersion: "2027-01",
      modules: [{ moduleKey: "support", accessLevel: "read" }],
    };
    const edited = await http()
      .patch(`/crm/admin/plans/${id}`)
      .set("authorization", admin)
      .send(edit)
      .expect(200);
    expect(edited.body.data).toMatchObject({ ...edit, name: "E2E Gold" });
    await http()
      .patch(`/crm/admin/plans/${id}`)
      .set("authorization", admin)
      .send({ planKey: "x" })
      .expect(400);

    await http().post(`/crm/admin/plans/${id}/publish`).set("authorization", admin).expect(200);
    const listed = await http().get("/crm/plans").expect(200);
    const publicPlan = listed.body.data.items.find((plan: { id: string }) => plan.id === id);
    // The new price is what a client is shown (AC-02.9).
    expect(publicPlan).toMatchObject({
      price: edit.price,
      termsVersion: "2027-01",
      modules: edit.modules,
    });
    expect(publicPlan).not.toHaveProperty("status");

    const retired = await http()
      .post(`/crm/admin/plans/${id}/retire`)
      .set("authorization", admin)
      .expect(200);
    expect(retired.body.data.status).toBe("retired");
    expect(await catalogueKeys()).not.toContain(PLAN.planKey);
    await http().post(`/crm/admin/plans/${id}/retire`).set("authorization", admin).expect(409);

    const audits = await prisma.auditEvent.findMany({
      where: { entityType: "plan", entityId: id },
    });
    expect(audits).toHaveLength(4);
    const modules = await prisma.planModule.findMany({ where: { planId: id } });
    expect(modules.filter((row) => row.deletedAt === null).map((row) => row.moduleKey)).toEqual([
      "support",
    ]);
  });

  it("lets Sales and Finance read but not write, and hides plans from everyone else", async () => {
    for (const subject of ["local:sm", "local:fa"]) {
      const list = await http()
        .get("/crm/admin/plans")
        .set("authorization", await bearer(subject))
        .expect(200);
      expect(
        list.body.data.items.some((plan: { planKey: string }) => plan.planKey === "discovery"),
      ).toBe(true);
      const second = { ...PLAN, planKey: `${KEY}_${subject.slice(6)}` };
      await http()
        .post("/crm/admin/plans")
        .set("authorization", await bearer(subject))
        .send(second)
        .expect(403);
    }
    // A role with no read of plans at all gets the absence answer, not a refusal (denial = absence).
    await http()
      .get("/crm/admin/plans")
      .set("authorization", await bearer("local:ht"))
      .expect(404);
    await http().get("/crm/admin/plans").expect(401);
  });
});
