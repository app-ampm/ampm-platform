import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

const VERSIONS_KEY = "legal.versions";
const MISSING = "0193a8b0-0000-7000-8000-00000000dead";
const PRIVACY_BODY = "## Who we are\nAMPM plans weddings.\n\n- your name\n- your phone";

interface AdminDocument {
  readonly id: string;
  readonly kind: string;
  readonly version: string;
  readonly status: string;
  readonly inForce: boolean;
  readonly publishedByName: string | null;
}

/**
 * The legal texts (D-242): the Super Admin drafts, changes and publishes the privacy notice, the terms
 * and the refund page; Finance reads; other staff are refused. Publishing a privacy version sets
 * `legal.versions`, so everyone is asked again, and a version everyone already accepted is refused.
 * The site reads the version in force, laid out as blocks, and nothing while none is published.
 */
describe("Legal documents (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let sa: string;
  let fa: string;
  let sm: string;
  let savedVersions: unknown;

  const api = () => request(app.getHttpServer());

  async function removeFixtures(): Promise<void> {
    const rows = await prisma.legalDocument.findMany({ select: { id: true } });
    await removeAuditEvents(prisma, { where: { entityId: { in: rows.map((row) => row.id) } } });
    await prisma.legalDocument.deleteMany({});
  }

  async function restoreVersions(): Promise<void> {
    if (savedVersions === undefined) {
      await prisma.configuration.deleteMany({ where: { configKey: VERSIONS_KEY } });
      return;
    }
    await prisma.configuration.update({
      where: { configKey: VERSIONS_KEY },
      data: { valueJson: savedVersions as object },
    });
  }

  async function currentVersions(): Promise<{ privacy: string; terms: string }> {
    const read = await api().get("/me/legal-consent").set("Authorization", sa).expect(200);
    return { privacy: read.body.data.privacyVersion, terms: read.body.data.termsVersion };
  }

  beforeAll(async () => {
    let mint: (subject: string) => Promise<string>;
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    sa = `Bearer ${await mint("local:admin")}`;
    fa = `Bearer ${await mint("local:fa")}`;
    sm = `Bearer ${await mint("local:sm")}`;
    await removeFixtures();
    const row = await prisma.configuration.findUnique({ where: { configKey: VERSIONS_KEY } });
    savedVersions = row?.valueJson ?? undefined;
  });

  afterAll(async () => {
    await removeFixtures();
    await restoreVersions();
    await removeAuditEvents(prisma, {
      where: { entityType: "configuration", afterJson: { path: ["privacy"], equals: "e2e-2027" } },
    });
    await app.close();
  });

  it("shows the site nothing while no version is published", async () => {
    await api().get("/legal/public/privacy").expect(404);
    await api().get("/legal/public/cookies").expect(400);
  });

  it("lets the Super Admin draft once per text, and refuses the version everyone accepted", async () => {
    const { privacy } = await currentVersions();
    await api()
      .post("/admin/legal-documents")
      .set("Authorization", sa)
      .send({ kind: "privacy", version: privacy, body: PRIVACY_BODY })
      .expect(409);
    const created = await api()
      .post("/admin/legal-documents")
      .set("Authorization", sa)
      .send({ kind: "privacy", version: "e2e-draft", body: PRIVACY_BODY })
      .expect(201);
    expect(created.body.data).toMatchObject({
      status: "draft",
      inForce: false,
      publishedByName: null,
    });
    await api()
      .post("/admin/legal-documents")
      .set("Authorization", sa)
      .send({ kind: "privacy", version: "e2e-other", body: "Another" })
      .expect(409);
    const audit = await prisma.auditEvent.count({
      where: { entityType: "legal_document", entityId: created.body.data.id, action: "create" },
    });
    expect(audit).toBe(1);
  });

  it("refuses Sales, lets Finance read, and refuses Finance a write", async () => {
    await api().get("/admin/legal-documents").set("Authorization", sm).expect(404);
    const read = await api().get("/admin/legal-documents").set("Authorization", fa).expect(200);
    expect(read.body.data.items).toHaveLength(1);
    await api()
      .post("/admin/legal-documents")
      .set("Authorization", fa)
      .send({ kind: "terms", version: "e2e-fa", body: "Terms" })
      .expect(403);
  });

  it("changes the draft, publishes it, and asks everyone to accept the new privacy version", async () => {
    const list = await api().get("/admin/legal-documents").set("Authorization", sa).expect(200);
    const draft = (list.body.data.items as AdminDocument[])[0];
    await api()
      .patch(`/admin/legal-documents/${draft?.id}`)
      .set("Authorization", sa)
      .send({ version: "e2e-2027", body: PRIVACY_BODY })
      .expect(200);
    const published = await api()
      .post(`/admin/legal-documents/${draft?.id}/publish`)
      .set("Authorization", sa)
      .expect(200);
    expect(published.body.data).toMatchObject({
      status: "published",
      inForce: true,
      version: "e2e-2027",
    });
    expect(published.body.data.publishedByName).toEqual(expect.any(String));
    const consent = await api().get("/me/legal-consent").set("Authorization", sa).expect(200);
    expect(consent.body.data).toMatchObject({ privacyVersion: "e2e-2027", required: true });
  });

  it("serves the site the version in force as blocks, and never changes a published version", async () => {
    const read = await api().get("/legal/public/privacy").expect(200);
    expect(read.body.data).toMatchObject({ kind: "privacy", version: "e2e-2027" });
    expect(read.body.data.blocks).toEqual([
      { type: "heading", text: "Who we are" },
      { type: "paragraph", text: "AMPM plans weddings." },
      { type: "list", items: ["your name", "your phone"] },
    ]);
    expect(Object.keys(read.body.data).sort()).toEqual([
      "blocks",
      "kind",
      "publishedAt",
      "version",
    ]);
    const list = await api().get("/admin/legal-documents").set("Authorization", sa).expect(200);
    const id = (list.body.data.items as AdminDocument[])[0]?.id;
    await api()
      .patch(`/admin/legal-documents/${id}`)
      .set("Authorization", sa)
      .send({ version: "e2e-2028", body: "Changed" })
      .expect(409);
    await api().post(`/admin/legal-documents/${id}/publish`).set("Authorization", sa).expect(409);
    await api()
      .post(`/admin/legal-documents/${MISSING}/publish`)
      .set("Authorization", sa)
      .expect(404);
  });

  it("publishes the refund page without touching the versions everyone accepts", async () => {
    const before = await currentVersions();
    const created = await api()
      .post("/admin/legal-documents")
      .set("Authorization", sa)
      .send({ kind: "refunds", version: "e2e-2027", body: "The subscription is non-refundable." })
      .expect(201);
    await api()
      .post(`/admin/legal-documents/${created.body.data.id}/publish`)
      .set("Authorization", sa)
      .expect(200);
    expect(await currentVersions()).toEqual(before);
    const read = await api().get("/legal/public/refunds").expect(200);
    expect(read.body.data.blocks).toEqual([
      { type: "paragraph", text: "The subscription is non-refundable." },
    ]);
  });
});
