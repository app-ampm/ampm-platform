import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

const SOURCE_NAME = "E2E Refdata Wedding Fair";
const FAIR_SOURCE = "e2e_refdata_wedding_fair";
const UNKNOWN_SERVICE = "e2e_refdata_unknown";
const CHARGEABLE_KEY = "consultancy.chargeable_services";
const MISSING = "0193a8b0-0000-7000-8000-00000000dead";

interface SourceBody {
  readonly id: string;
  readonly sourceKey: string;
  readonly name: string;
  readonly isActive: boolean;
  readonly isSystem: boolean;
  readonly leadCount: number;
}

interface ServiceBody {
  readonly id: string;
  readonly serviceKey: string;
  readonly name: string;
  readonly isActive: boolean;
  readonly chargeable: boolean;
  readonly canBeChargeable: boolean;
}

interface ReferenceBody {
  readonly leadSources: readonly SourceBody[];
  readonly serviceTypes: readonly ServiceBody[];
}

/**
 * TW-93 reference data (W7 slice 7d-1, D-237): the Super Admin adds lead sources and renames or retires
 * them and the service types, and marks a service chargeable through the configuration entry the
 * enquiry form reads. Finance reads; other roles are refused. A system source cannot be retired.
 */
describe("Reference data (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let sa: string;
  let fa: string;
  let sm: string;
  let siteVisit: { id: string; name: string; isActive: boolean };
  let savedChargeable: unknown;

  const api = () => request(app.getHttpServer());

  async function removeFixtures(): Promise<void> {
    const sources = await prisma.leadSource.findMany({
      where: { sourceKey: { startsWith: "e2e_refdata_" } },
      select: { id: true },
    });
    const services = await prisma.serviceType.findMany({
      where: { serviceKey: UNKNOWN_SERVICE },
      select: { id: true },
    });
    const ids = [...sources, ...services].map((row) => row.id);
    await removeAuditEvents(prisma, { where: { entityId: { in: ids } } });
    await prisma.leadSource.deleteMany({ where: { id: { in: sources.map((s) => s.id) } } });
    await prisma.serviceType.deleteMany({ where: { serviceKey: UNKNOWN_SERVICE } });
  }

  async function restoreChargeable(): Promise<void> {
    if (savedChargeable === undefined) {
      await prisma.configuration.deleteMany({ where: { configKey: CHARGEABLE_KEY } });
      return;
    }
    await prisma.configuration.update({
      where: { configKey: CHARGEABLE_KEY },
      data: { valueJson: savedChargeable as object },
    });
  }

  beforeAll(async () => {
    let mint: (subject: string) => Promise<string>;
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    sa = `Bearer ${await mint("local:admin")}`;
    fa = `Bearer ${await mint("local:fa")}`;
    sm = `Bearer ${await mint("local:sm")}`;
    await removeFixtures();
    const row = await prisma.configuration.findUnique({ where: { configKey: CHARGEABLE_KEY } });
    savedChargeable = row?.valueJson ?? undefined;
    siteVisit = await prisma.serviceType.findUniqueOrThrow({
      where: { serviceKey: "site_visit" },
      select: { id: true, name: true, isActive: true },
    });
    await prisma.serviceType.create({
      data: { serviceKey: UNKNOWN_SERVICE, name: "E2E unknown service", category: "other" },
    });
  });

  afterAll(async () => {
    await prisma.serviceType.update({
      where: { id: siteVisit.id },
      data: { name: siteVisit.name, isActive: siteVisit.isActive },
    });
    await removeAuditEvents(prisma, {
      where: { entityType: "service_type", entityId: siteVisit.id },
    });
    await restoreChargeable();
    await removeFixtures();
    await app.close();
  });

  it("lists sources and services for the Super Admin and Finance, and Sales finds nothing", async () => {
    const read = await api().get("/crm/reference-data").set("Authorization", sa).expect(200);
    const body = read.body.data as ReferenceBody;
    const website = body.leadSources.find((source) => source.sourceKey === "website");
    expect(website?.isSystem).toBe(true);
    const unknown = body.serviceTypes.find((type) => type.serviceKey === UNKNOWN_SERVICE);
    expect(unknown).toMatchObject({ canBeChargeable: false, chargeable: false });
    await api().get("/crm/reference-data").set("Authorization", fa).expect(200);
    // No grant on the configuration resource at all reads as absence.
    await api().get("/crm/reference-data").set("Authorization", sm).expect(404);
  });

  it("adds a lead source keyed from its name, once, and shows it on the New lead form", async () => {
    await api()
      .post("/crm/lead-sources")
      .set("Authorization", fa)
      .send({ name: SOURCE_NAME })
      .expect(403);
    const made = await api()
      .post("/crm/lead-sources")
      .set("Authorization", sa)
      .send({ name: SOURCE_NAME })
      .expect(201);
    const source = made.body.data as SourceBody;
    expect(source).toMatchObject({ sourceKey: FAIR_SOURCE, isActive: true, leadCount: 0 });
    await api()
      .post("/crm/lead-sources")
      .set("Authorization", sa)
      .send({ name: `${SOURCE_NAME}!` })
      .expect(409);
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "lead_source", entityId: source.id, action: "create" },
    });
    expect(audit?.afterJson).toMatchObject({ sourceKey: FAIR_SOURCE });
    const offered = await api().get("/crm/lead-sources").set("Authorization", sm).expect(200);
    const keys = (offered.body.data.items as { sourceKey: string }[]).map((s) => s.sourceKey);
    expect(keys).toContain(FAIR_SOURCE);
  });

  it("renames and retires a source, but never retires a system source", async () => {
    const source = await prisma.leadSource.findUniqueOrThrow({ where: { sourceKey: FAIR_SOURCE } });
    const renamed = await api()
      .patch(`/crm/lead-sources/${source.id}`)
      .set("Authorization", sa)
      .send({ name: "E2E Refdata Fair", isActive: false })
      .expect(200);
    expect(renamed.body.data).toMatchObject({ sourceKey: FAIR_SOURCE, isActive: false });
    const offered = await api().get("/crm/lead-sources").set("Authorization", sm).expect(200);
    const keys = (offered.body.data.items as { sourceKey: string }[]).map((s) => s.sourceKey);
    expect(keys).not.toContain(FAIR_SOURCE);
    const website = await prisma.leadSource.findUniqueOrThrow({ where: { sourceKey: "website" } });
    await api()
      .patch(`/crm/lead-sources/${website.id}`)
      .set("Authorization", sa)
      .send({ isActive: false })
      .expect(409);
    await api()
      .patch(`/crm/lead-sources/${MISSING}`)
      .set("Authorization", sa)
      .send({ name: "Nothing" })
      .expect(404);
  });

  it("renames a service and toggles whether it is chargeable through configuration", async () => {
    const off = await api()
      .patch(`/crm/service-types/${siteVisit.id}`)
      .set("Authorization", sa)
      .send({ name: "Venue visit", chargeable: false })
      .expect(200);
    expect(off.body.data).toMatchObject({ name: "Venue visit", chargeable: false });
    const config = await api()
      .get(`/admin/configurations/${CHARGEABLE_KEY}`)
      .set("Authorization", sa)
      .expect(200);
    expect(config.body.data.value.chargeableServiceKeys).not.toContain("site_visit");
    const on = await api()
      .patch(`/crm/service-types/${siteVisit.id}`)
      .set("Authorization", sa)
      .send({ chargeable: true })
      .expect(200);
    expect(on.body.data).toMatchObject({ chargeable: true, canBeChargeable: true });
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "service_type", entityId: siteVisit.id },
    });
    expect(audit?.afterJson).toMatchObject({ name: "Venue visit" });
  });

  it("refuses a chargeable switch on an unknown service, and Finance's writes", async () => {
    const unknown = await prisma.serviceType.findUniqueOrThrow({
      where: { serviceKey: UNKNOWN_SERVICE },
    });
    await api()
      .patch(`/crm/service-types/${unknown.id}`)
      .set("Authorization", sa)
      .send({ chargeable: true })
      .expect(400);
    await api()
      .patch(`/crm/service-types/${siteVisit.id}`)
      .set("Authorization", fa)
      .send({ isActive: false })
      .expect(403);
  });
});
