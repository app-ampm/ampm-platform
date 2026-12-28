import { randomUUID } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

const TITLE = "E2E Docadmin";
const MINUTE = 60_000;

interface DocBody {
  readonly id: string;
  readonly title: string;
  readonly ownerType: string;
  readonly versionNumber: number;
  readonly visibility: string;
  readonly activeLinks: number;
}

interface LinkBody {
  readonly id: string;
  readonly status: string;
  readonly revokedAt: string | null;
}

/**
 * TW-44 documents (W7 slice 7d-2, D-238): the Super Admin lists every owner's files (the latest
 * version of each), filters them, reads a file's access links and revokes one still open. Only the
 * Super Admin reads links, so every other role is refused.
 */
describe("Documents admin (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let sa: string;
  let fa: string;
  let sm: string;
  const hotelId = randomUUID();
  const agreementId = randomUUID();
  const ids = { first: randomUUID(), second: randomUUID(), agreement: randomUUID() };
  const links = { open: randomUUID(), expired: randomUUID(), revoked: randomUUID() };

  const api = () => request(app.getHttpServer());

  async function removeFixtures(): Promise<void> {
    const owners = { ownerId: { in: [hotelId, agreementId] } };
    const documents = await prisma.document.findMany({ where: owners, select: { id: true } });
    const documentIds = documents.map((row) => row.id);
    await removeAuditEvents(prisma, { where: { entityId: { in: Object.values(links) } } });
    await prisma.documentAccessLink.deleteMany({ where: { documentId: { in: documentIds } } });
    await prisma.document.deleteMany({ where: owners });
  }

  async function seed(): Promise<void> {
    const uploader = await prisma.user.findFirstOrThrow({ select: { id: true } });
    const base = { mimeType: "application/pdf", sizeBytes: 2048, uploadedBy: uploader.id };
    const at = (minutes: number) => new Date(Date.now() - minutes * MINUTE);
    await prisma.document.createMany({
      data: [
        {
          ...base,
          id: ids.first,
          ownerType: "hotel",
          ownerId: hotelId,
          title: `${TITLE} fact sheet`,
          documentType: "fact_sheet",
          storageKey: `e2e/${ids.first}`,
          createdAt: at(30),
        },
        {
          ...base,
          id: ids.second,
          ownerType: "hotel",
          ownerId: hotelId,
          title: `${TITLE} fact sheet`,
          documentType: "fact_sheet",
          storageKey: `e2e/${ids.second}`,
          versionNumber: 2,
          previousVersionId: ids.first,
          createdAt: at(20),
        },
        {
          ...base,
          id: ids.agreement,
          ownerType: "service_agreement",
          ownerId: agreementId,
          title: `${TITLE} signed copy`,
          documentType: "contract",
          storageKey: `e2e/${ids.agreement}`,
          visibility: "client",
          createdAt: at(10),
        },
      ],
    });
    const link = { documentId: ids.second, maxDownloads: 3, createdBy: uploader.id };
    await prisma.documentAccessLink.createMany({
      data: [
        {
          ...link,
          id: links.open,
          tokenHash: randomUUID(),
          expiresAt: new Date(Date.now() + 15 * MINUTE),
        },
        { ...link, id: links.expired, tokenHash: randomUUID(), expiresAt: at(5) },
        {
          ...link,
          id: links.revoked,
          tokenHash: randomUUID(),
          expiresAt: new Date(Date.now() + 15 * MINUTE),
          revokedAt: at(1),
        },
      ],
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
    await seed();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("lists the latest version of each file, newest first, with its open links", async () => {
    const response = await api()
      .get("/documents-admin/documents")
      .query({ q: TITLE })
      .set("Authorization", sa);
    expect(response.status).toBe(200);
    const items: DocBody[] = response.body.data.items;
    expect(items.map((item) => item.id)).toEqual([ids.agreement, ids.second]);
    expect(items[1]).toMatchObject({ versionNumber: 2, ownerType: "hotel", activeLinks: 1 });
    expect(items[0]).toMatchObject({ visibility: "client", activeLinks: 0 });
  });

  it("filters by owner, type and visibility, and pages with a cursor", async () => {
    const owner = await api()
      .get("/documents-admin/documents")
      .query({ q: TITLE, ownerType: "service_agreement" })
      .set("Authorization", sa);
    expect(owner.body.data.items.map((item: DocBody) => item.id)).toEqual([ids.agreement]);
    const type = await api()
      .get("/documents-admin/documents")
      .query({ q: TITLE, documentType: "fact_sheet", visibility: "internal" })
      .set("Authorization", sa);
    expect(type.body.data.items.map((item: DocBody) => item.id)).toEqual([ids.second]);
    const first = await api()
      .get("/documents-admin/documents")
      .query({ q: TITLE, limit: 1 })
      .set("Authorization", sa);
    expect(first.body.data.nextCursor).toBe(ids.agreement);
    const next = await api()
      .get("/documents-admin/documents")
      .query({ q: TITLE, limit: 1, cursor: ids.agreement })
      .set("Authorization", sa);
    expect(next.body.data).toMatchObject({ items: [{ id: ids.second }], nextCursor: null });
    const unknown = await api()
      .get("/documents-admin/documents")
      .query({ ownerType: "lead" })
      .set("Authorization", sa);
    expect(unknown.status).toBe(400);
  });

  it("shows a file's links with where each stands", async () => {
    const response = await api()
      .get(`/documents-admin/documents/${ids.second}`)
      .set("Authorization", sa);
    expect(response.status).toBe(200);
    const statuses = Object.fromEntries(
      response.body.data.links.map((link: LinkBody) => [link.id, link.status]),
    );
    expect(statuses).toEqual({
      [links.open]: "active",
      [links.expired]: "expired",
      [links.revoked]: "revoked",
    });
    expect(JSON.stringify(response.body)).not.toMatch(/tokenHash|storageKey/);
    const missing = await api()
      .get(`/documents-admin/documents/${randomUUID()}`)
      .set("Authorization", sa);
    expect(missing.status).toBe(404);
  });

  it("revokes an open link once, audited, and refuses a link that cannot be opened", async () => {
    const path = (link: string) => `/documents-admin/documents/${ids.second}/links/${link}/revoke`;
    const revoked = await api().post(path(links.open)).set("Authorization", sa);
    expect(revoked.status).toBe(200);
    expect(revoked.body.data).toMatchObject({ id: links.open, status: "revoked" });
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "document_access_link", entityId: links.open },
    });
    expect(audit).toMatchObject({ action: "update" });
    expect(audit?.afterJson).toMatchObject({ documentId: ids.second });
    expect((await api().post(path(links.open)).set("Authorization", sa)).status).toBe(409);
    expect((await api().post(path(links.expired)).set("Authorization", sa)).status).toBe(409);
    expect((await api().post(path(randomUUID())).set("Authorization", sa)).status).toBe(404);
    const elsewhere = `/documents-admin/documents/${ids.agreement}/links/${links.expired}/revoke`;
    expect((await api().post(elsewhere).set("Authorization", sa)).status).toBe(404);
  });

  it("refuses every other role", async () => {
    for (const bearer of [fa, sm]) {
      const list = await api().get("/documents-admin/documents").set("Authorization", bearer);
      expect([403, 404]).toContain(list.status);
      const revoke = await api()
        .post(`/documents-admin/documents/${ids.second}/links/${links.open}/revoke`)
        .set("Authorization", bearer);
      expect([403, 404]).toContain(revoke.status);
    }
  });
});
