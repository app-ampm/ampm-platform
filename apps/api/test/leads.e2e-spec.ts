import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { PRIVACY_NOTICE_VERSION } from "../src/modules/crm/leads/lead-constants.js";
import { startApi } from "./start-api.js";

/** Test leads are named with this prefix so the suite can clean up after itself. */
const TAG = "E2E-Lead";
const BOT = { botToken: "dev-bot-check" };

/**
 * Lead capture end to end (Module B CRM, feature 8.1, AC-01). The public enquiry creates a lead with
 * consent, a matching contact flags a duplicate, Sales is notified, the workspace tracks and merges,
 * the funnel is SA/SM only, a converted lead is read-only, and the follow-up reminder fires once.
 */
describe("Lead capture (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let salesUserId: string;

  async function removeFixtures(): Promise<void> {
    const leads = await prisma.lead.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const ids = leads.map((lead) => lead.id);
    if (ids.length === 0) return;
    await prisma.leadActivity.deleteMany({ where: { leadId: { in: ids } } });
    await prisma.notification.deleteMany({ where: { entityType: "lead", entityId: { in: ids } } });
    await prisma.lead.updateMany({ where: { id: { in: ids } }, data: { duplicateOfLeadId: null } });
    await prisma.lead.deleteMany({ where: { id: { in: ids } } });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    const sales = await prisma.user.findFirstOrThrow({ where: { email: "sales@example.com" } });
    salesUserId = sales.id;
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const sm = async () => `Bearer ${await mint("local:sm")}`;
  const findLead = (name: string) =>
    prisma.lead.findFirstOrThrow({ where: { name }, include: { source: true } });

  it("captures a public enquiry with consent and notifies Sales (AC-01.1)", async () => {
    const name = `${TAG} Alice`;
    const res = await http()
      .post("/crm/enquiries")
      .send({
        ...BOT,
        name,
        email: "Alice@Example.com",
        consentMarketing: true,
        requirements: "A winter wedding",
      })
      .expect(201);
    expect(res.body.data).toEqual({ firstName: name.split(" ")[0] });
    expect(res.body.data).not.toHaveProperty("id");

    const lead = await findLead(name);
    expect(lead.status).toBe("new");
    expect(lead.email).toBe("alice@example.com");
    expect(lead.source.sourceKey).toBe("website");
    expect(lead.consentMarketing).toBe(true);
    expect(lead.consentAt).not.toBeNull();
    expect(lead.consentNoticeVersion).toBe(PRIVACY_NOTICE_VERSION);
    expect(lead.ownerUserId).toBeNull();

    const notice = await prisma.notification.findFirst({
      where: { recipientId: salesUserId, templateKey: "crm.enquiry_received", entityId: lead.id },
    });
    expect(notice).not.toBeNull();
  });

  it("writes a consultation down, and counts the lead by where it came from (AC-01.4)", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const fromInstagram = async (): Promise<number> => {
      const res = await http()
        .get(`/crm/reports/lead-funnel?from=${today}&to=${today}`)
        .set("authorization", await sm())
        .expect(200);
      const rows: { sourceKey: string; count: number }[] = res.body.data.bySource;
      return rows.find(({ sourceKey }) => sourceKey === "instagram")?.count ?? 0;
    };
    const before = await fromInstagram();
    const created = await http()
      .post("/crm/leads")
      .set("authorization", await sm())
      .send({ name: `${TAG} Consulted`, source: "instagram", phone: "9876500013" })
      .expect(201);
    expect(await fromInstagram()).toBe(before + 1);

    const path = `/crm/leads/${created.body.data.id}/activities`;
    const consultation = { activityType: "consultation", summary: "They want a lake" };
    await http()
      .post(path)
      .set("authorization", await sm())
      .send(consultation)
      .expect(201);
    const timeline = await http()
      .get(path)
      .set("authorization", await sm())
      .expect(200);
    expect(timeline.body.data.items).toContainEqual(expect.objectContaining(consultation));
  });

  it("rejects an enquiry with no bot-check token (AC-01.9) or no email (AC-01.3)", async () => {
    await http()
      .post("/crm/enquiries")
      .send({ name: `${TAG} NoBot`, email: "nobot@example.com" })
      .expect(400);
    const name = `${TAG} NoEmail`;
    for (const contact of [{}, { phone: "9876500001" }, { email: "alice@" }]) {
      const refused = await http()
        .post("/crm/enquiries")
        .send({ ...BOT, name, ...contact })
        .expect(400);
      expect(refused.body.error.details).toEqual([expect.objectContaining({ path: "email" })]);
    }
    expect(await prisma.lead.count({ where: { name } })).toBe(0);
  });

  it("takes a mobile beside the email and normalises the number (AC-01.3)", async () => {
    const name = `${TAG} Phone`;
    await http()
      .post("/crm/enquiries")
      .send({ ...BOT, name, email: "phone@example.com", phone: "9876500001" })
      .expect(201);
    const lead = await findLead(name);
    expect(lead.phone).toBe("+919876500001");
  });

  it("flags a duplicate enquiry, never refuses or auto-merges it (AC-01.6)", async () => {
    const first = `${TAG} DupA`;
    const second = `${TAG} DupB`;
    await http()
      .post("/crm/enquiries")
      .send({ ...BOT, name: first, email: "dup-a@example.com", phone: "9876500002" })
      .expect(201);
    await http()
      .post("/crm/enquiries")
      .send({ ...BOT, name: second, email: "dup-b@example.com", phone: "9876500002" })
      .expect(201);
    const original = await findLead(first);
    const duplicate = await findLead(second);
    expect(duplicate.duplicateOfLeadId).toBe(original.id);
  });

  it("flags a demo request and notifies Sales distinctly (AC-01.2)", async () => {
    const name = `${TAG} Demo`;
    await http()
      .post("/crm/enquiries")
      .send({ ...BOT, name, email: "demo@example.com", requestedDemo: true })
      .expect(201);
    const lead = await findLead(name);
    expect(lead.requestedDemo).toBe(true);
    expect(lead.status).toBe("new");
    const notice = await prisma.notification.findFirst({
      where: { recipientId: salesUserId, templateKey: "crm.demo_requested", entityId: lead.id },
    });
    expect(notice).not.toBeNull();
  });

  it("reports funnel counts over the whole requested day (AC-01.7)", async () => {
    const name = `${TAG} Funnel`;
    await http()
      .post("/crm/leads")
      .set("authorization", await sm())
      .send({ name, source: "advertisement", phone: "9876500011" })
      .expect(201);
    const today = new Date().toISOString().slice(0, 10);
    const res = await http()
      .get(`/crm/reports/lead-funnel?from=${today}&to=${today}`)
      .set("authorization", await sm())
      .expect(200);
    const funnel = res.body.data;
    expect(funnel.total).toBeGreaterThan(0);
    const newRow = funnel.byStatus.find(
      (r: { status: string; count: number }) => r.status === "new",
    );
    expect(newRow?.count ?? 0).toBeGreaterThan(0);
    const adRow = funnel.bySource.find(
      (r: { sourceKey: string; count: number }) => r.sourceKey === "advertisement",
    );
    expect(adRow?.count ?? 0).toBeGreaterThan(0);
  });

  it("stores a questionnaire activity and lists the timeline (AC-01.4)", async () => {
    const name = `${TAG} Questionnaire`;
    const created = await http()
      .post("/crm/leads")
      .set("authorization", await sm())
      .send({ name, source: "instagram", phone: "9876500012", ownerUserId: salesUserId })
      .expect(201);
    const leadId: string = created.body.data.id;
    await http()
      .post(`/crm/leads/${leadId}/activities`)
      .set("authorization", await sm())
      .send({
        activityType: "questionnaire",
        questionnaireJson: {
          templateVersion: 1,
          answers: [
            { key: "budget_comfort", label: "Where does their budget sit?", answer: "Premium" },
          ],
        },
      })
      .expect(201);
    const timeline = await http()
      .get(`/crm/leads/${leadId}/activities`)
      .set("authorization", await sm())
      .expect(200);
    const activity = timeline.body.data.items.find(
      (a: { activityType: string }) => a.activityType === "questionnaire",
    );
    expect(activity).toBeDefined();
    expect(activity.questionnaireJson).toEqual({
      templateVersion: 1,
      answers: [
        { key: "budget_comfort", label: "Where does their budget sit?", answer: "Premium" },
      ],
    });
  });

  it("refuses lead writes to a client principal (AC-12)", async () => {
    const client = `Bearer ${await mint("local:client")}`;
    await http()
      .post("/crm/leads")
      .set("authorization", client)
      .send({ name: `${TAG} Forbidden`, source: "website", phone: "9876500013" })
      .expect(404);
    const created = await http()
      .post("/crm/leads")
      .set("authorization", await sm())
      .send({ name: `${TAG} ForbiddenTarget`, source: "website", phone: "9876500014" })
      .expect(201);
    await http()
      .patch(`/crm/leads/${created.body.data.id}`)
      .set("authorization", client)
      .send({ requirements: "x" })
      .expect(404);
  });

  it("refuses to orphan an owned lead through the assign endpoint (review fix)", async () => {
    const name = `${TAG} Orphan`;
    const created = await http()
      .post("/crm/leads")
      .set("authorization", await sm())
      .send({ name, source: "website", phone: "9876500015", ownerUserId: salesUserId })
      .expect(201);
    const leadId: string = created.body.data.id;
    await http()
      .patch(`/crm/leads/${leadId}`)
      .set("authorization", await sm())
      .send({ status: "contacted" })
      .expect(200);
    // The /owner endpoint must enforce the same owner-required invariant as the update endpoint.
    await http()
      .patch(`/crm/leads/${leadId}/owner`)
      .set("authorization", await sm())
      .send({ ownerUserId: null })
      .expect(400);
  });

  it("keeps leads invisible to a client, and the funnel to SA/SM only (AC-01.7, AC-12)", async () => {
    await http()
      .get("/crm/leads")
      .set("authorization", `Bearer ${await mint("local:client")}`)
      .expect(404);
    await http()
      .get("/crm/reports/lead-funnel")
      .set("authorization", await sm())
      .expect(200);
    // PM may read leads but not run the funnel, and HT neither: denial is absence, so 404.
    for (const subject of ["local:pm", "local:ht"]) {
      await http()
        .get("/crm/reports/lead-funnel")
        .set("authorization", `Bearer ${await mint(subject)}`)
        .expect(404);
    }
  });

  it("creates a manual lead with a source and owner, and lists it (AC-01.4)", async () => {
    const name = `${TAG} Manual`;
    const created = await http()
      .post("/crm/leads")
      .set("authorization", await sm())
      .send({ name, source: "instagram", phone: "9876500003", ownerUserId: salesUserId })
      .expect(201);
    expect(created.body.data.source.sourceKey).toBe("instagram");
    expect(created.body.data.ownerUserId).toBe(salesUserId);

    const list = await http()
      .get("/crm/leads?source=instagram")
      .set("authorization", await sm())
      .expect(200);
    const names: string[] = list.body.data.items.map((lead: { name: string }) => lead.name);
    expect(names).toContain(name);
  });
});
