import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-Workspace";

/**
 * The Sales workspace's board tools (TW-10/TW-11, D-234): the pipeline's unassigned, destination and
 * wedding-date filters, the active lead sources, the questionnaire template, and bulk assign — all or
 * nothing, for the roles that edit leads.
 */
describe("Lead workspace (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let salesUserId: string;
  let destinationId: string;

  async function removeFixtures(): Promise<void> {
    const leads = await prisma.lead.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const ids = leads.map((lead) => lead.id);
    if (ids.length === 0) return;
    await prisma.leadActivity.deleteMany({ where: { leadId: { in: ids } } });
    await prisma.notification.deleteMany({ where: { entityType: "lead", entityId: { in: ids } } });
    await prisma.lead.deleteMany({ where: { id: { in: ids } } });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    salesUserId = (await prisma.user.findFirstOrThrow({ where: { email: "sales@example.com" } }))
      .id;
    destinationId = (await prisma.destination.findFirstOrThrow({ where: { deletedAt: null } })).id;
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = async (subject: string) => `Bearer ${await mint(subject)}`;

  async function createLead(suffix: string, extra: Record<string, unknown> = {}): Promise<string> {
    const res = await http()
      .post("/crm/leads")
      .set("authorization", await as("local:sm"))
      .send({
        name: `${TAG} ${suffix}`,
        source: "instagram",
        phone: `98765${String(Math.random()).slice(2, 7)}`,
        ...extra,
      })
      .expect(201);
    return res.body.data.id;
  }

  async function listNames(query: string): Promise<string[]> {
    const res = await http()
      .get(`/crm/leads?q=${encodeURIComponent(TAG)}&limit=100&${query}`)
      .set("authorization", await as("local:sm"))
      .expect(200);
    return res.body.data.items
      .map((lead: { name: string }) => lead.name.replace(`${TAG} `, ""))
      .sort();
  }

  it("filters by unassigned, destination and overlapping wedding dates", async () => {
    await createLead("Feb", {
      tentativeDateFrom: "2027-02-10",
      tentativeDateTo: "2027-02-12",
      destinationId,
    });
    await createLead("Spans", {
      tentativeDateFrom: "2027-01-28",
      tentativeDateTo: "2027-02-02",
      ownerUserId: salesUserId,
    });
    await createLead("OneDay", { tentativeDateFrom: "2027-02-20" });
    await createLead("April", { tentativeDateFrom: "2027-04-01", tentativeDateTo: "2027-04-03" });
    await createLead("NoDates");

    expect(await listNames("weddingFrom=2027-02-01&weddingTo=2027-02-28")).toEqual([
      "Feb",
      "OneDay",
      "Spans",
    ]);
    expect(await listNames("weddingFrom=2027-03-01")).toEqual(["April"]);
    expect(await listNames("weddingTo=2027-01-31")).toEqual(["Spans"]);
    expect(await listNames(`destinationId=${destinationId}`)).toEqual(["Feb"]);
    expect(await listNames("unassigned=true")).not.toContain("Spans");
    await http()
      .get(`/crm/leads?unassigned=true&ownerUserId=${salesUserId}`)
      .set("authorization", await as("local:sm"))
      .expect(400);
  });

  it("lists the active lead sources and the questionnaire template to every role that reads leads", async () => {
    for (const subject of ["local:sm", "local:pm"]) {
      const sources = await http()
        .get("/crm/lead-sources")
        .set("authorization", await as(subject))
        .expect(200);
      const keys = sources.body.data.items.map((s: { sourceKey: string }) => s.sourceKey);
      expect(keys).toEqual(expect.arrayContaining(["website", "instagram", "call"]));
      const template = await http()
        .get("/crm/lead-questionnaire")
        .set("authorization", await as(subject))
        .expect(200);
      expect(template.body.data.version).toBeGreaterThanOrEqual(1);
      expect(template.body.data.questions.length).toBeGreaterThan(0);
    }
    await http()
      .get("/crm/lead-sources")
      .set("authorization", await as("local:client"))
      .expect(404);
  });

  it("assigns many leads at once and audits each", async () => {
    const a = await createLead("BulkA");
    const b = await createLead("BulkB");
    const res = await http()
      .post("/crm/leads/bulk-assign")
      .set("authorization", await as("local:sm"))
      .send({ leadIds: [a, b], ownerUserId: salesUserId })
      .expect(200);
    expect(res.body.data).toEqual({ assigned: 2 });
    const owners = await prisma.lead.findMany({
      where: { id: { in: [a, b] } },
      select: { ownerUserId: true },
    });
    expect(owners.every((lead) => lead.ownerUserId === salesUserId)).toBe(true);
    const audits = await prisma.auditEvent.count({
      where: { entityType: "lead", entityId: { in: [a, b] } },
    });
    expect(audits).toBeGreaterThanOrEqual(2);
  });

  it("refuses the whole batch when one lead cannot take the change", async () => {
    const open = await createLead("BulkOpen");
    const contacted = await createLead("BulkContacted", { ownerUserId: salesUserId });
    await http()
      .patch(`/crm/leads/${contacted}`)
      .set("authorization", await as("local:sm"))
      .send({ status: "contacted" })
      .expect(200);
    await http()
      .post("/crm/leads/bulk-assign")
      .set("authorization", await as("local:sm"))
      .send({ leadIds: [open, contacted], ownerUserId: null })
      .expect(400);
    const untouched = await prisma.lead.findUniqueOrThrow({ where: { id: contacted } });
    expect(untouched.ownerUserId).toBe(salesUserId);

    await http()
      .post("/crm/leads/bulk-assign")
      .set("authorization", await as("local:sm"))
      .send({ leadIds: [open, "018f0000-0000-7000-8000-00000000dead"], ownerUserId: salesUserId })
      .expect(404);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: open } })).ownerUserId).toBeNull();
  });

  it("keeps bulk assign to the roles that edit leads", async () => {
    const lead = await createLead("BulkRead");
    await http()
      .post("/crm/leads/bulk-assign")
      .set("authorization", await as("local:pm"))
      .send({ leadIds: [lead], ownerUserId: salesUserId })
      .expect((res) => expect([403, 404]).toContain(res.status));
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead } })).ownerUserId).toBeNull();
  });
});
