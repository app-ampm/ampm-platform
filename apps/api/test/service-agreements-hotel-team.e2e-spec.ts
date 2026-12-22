import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-AgreeHotel";
const PDF = Buffer.from("%PDF-1.4\n% E2E signed hotel agreement\n%%EOF\n");
const OCTET = "application/octet-stream";
const NO_SUCH_ID = "0193a8b0-0000-7000-8000-00000000beef";
const AGREEMENTS = "/crm/service-agreements";

/**
 * The Hotel team's hold on service agreements (permission-matrix §5.2 row 159, "CRU hotel services"): it
 * drafts, edits, sends, records and activates agreements for hotel services, and any other agreement is
 * absent to it, the 404 of a missing one. Sales, the Super Admin and Finance reach what they did before.
 */
describe("Service agreements: the Hotel team's hotel services (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let storageDir: string;
  let accountId: string;
  let hotelTypeId: string;
  let designTypeId: string;

  const http = () => request(app.getHttpServer());
  const as = async (subject: string) => `Bearer ${await mint(subject)}`;

  const draftBody = (serviceTypeId: string) => ({
    accountId,
    serviceTypeId,
    hotelEnquiryId: null,
    scopeText: "Negotiate room rates for the February wedding.",
    fee: { minor: 2500000, currency: "INR" },
    feeStructure: "fixed",
    termsVersion: "v1",
  });
  const post = async (subject: string, path: string, body?: object) =>
    http()
      .post(path)
      .set("authorization", await as(subject))
      .send(body);
  const patch = async (subject: string, path: string, body: object) =>
    http()
      .patch(path)
      .set("authorization", await as(subject))
      .send(body);
  const get = async (subject: string, path: string) =>
    http()
      .get(path)
      .set("authorization", await as(subject));
  const attach = async (subject: string, id: string) =>
    http()
      .post(`${AGREEMENTS}/${id}/signed-copy`)
      .set("authorization", await as(subject))
      .set("content-type", OCTET)
      .send(PDF);
  const draft = async (subject: string, serviceTypeId: string): Promise<string> => {
    const created = await post(subject, AGREEMENTS, draftBody(serviceTypeId));
    expect(created.status).toBe(201);
    return created.body.data.id as string;
  };
  const listedIds = async (subject: string): Promise<string[]> => {
    const listed = await get(subject, `${AGREEMENTS}?accountId=${accountId}`);
    expect(listed.status).toBe(200);
    return listed.body.data.items.map((row: { id: string }) => row.id);
  };

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountIds = accounts.map((account) => account.id);
    const agreements = await prisma.serviceAgreement.findMany({
      where: { accountId: { in: accountIds } },
      select: { id: true },
    });
    const documentWhere = { ownerId: { in: agreements.map((agreement) => agreement.id) } };
    await prisma.documentAccessLink.deleteMany({ where: { document: documentWhere } });
    await prisma.document.deleteMany({ where: documentWhere });
    await prisma.serviceAgreement.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
  }

  const typeId = async (serviceKey: string): Promise<string> =>
    (await prisma.serviceType.findUniqueOrThrow({ where: { serviceKey } })).id;

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "ampm-agreement-hotel-"));
    process.env["STORAGE_LOCAL_DIR"] = storageDir;
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    hotelTypeId = await typeId("negotiation");
    designTypeId = await typeId("design");
    accountId = (
      await prisma.clientAccount.create({
        data: { name: `${TAG} couple`, status: "active" },
        select: { id: true },
      })
    ).id;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
    await rm(storageDir, { recursive: true, force: true });
  });

  it("drafts, edits, sends, records as signed and activates a hotel service's agreement", async () => {
    const id = await draft("local:ht", hotelTypeId);
    const edited = await patch("local:ht", `${AGREEMENTS}/${id}`, { scopeText: "Hold 60 rooms." });
    expect(edited.status).toBe(200);
    expect(edited.body.data).toMatchObject({ scopeText: "Hold 60 rooms.", status: "draft" });

    const status = `${AGREEMENTS}/${id}/status`;
    expect((await patch("local:ht", status, { status: "sent" })).status).toBe(200);
    // Accepting stays the client's move, whoever asks.
    expect((await patch("local:ht", status, { status: "accepted" })).status).toBe(409);
    expect((await attach("local:ht", id)).body.data).toMatchObject({ status: "accepted" });
    expect((await post("local:ht", `${AGREEMENTS}/${id}/signed-copy/link`)).status).toBe(201);
    expect((await patch("local:ht", status, { status: "active" })).body.data).toMatchObject({
      id,
      status: "active",
    });
    expect((await get("local:ht", `${AGREEMENTS}/${id}`)).status).toBe(200);
  });

  it("finds any other service's agreement absent on every route, and changes nothing on it", async () => {
    const id = await draft("local:sm", designTypeId);
    const path = `${AGREEMENTS}/${id}`;
    const answers = [
      await get("local:ht", path),
      await patch("local:ht", path, { scopeText: "Taken over." }),
      await patch("local:ht", `${path}/status`, { status: "sent" }),
      await attach("local:ht", id),
      await post("local:ht", `${path}/signed-copy/link`),
    ];
    const missing = await get("local:ht", `${AGREEMENTS}/${NO_SUCH_ID}`);
    expect(missing.status).toBe(404);
    for (const answer of answers) {
      expect(answer.status).toBe(404);
      expect(answer.body.error.code).toBe(missing.body.error.code);
    }
    const row = await prisma.serviceAgreement.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({
      status: "draft",
      scopeText: draftBody(designTypeId).scopeText,
      documentId: null,
    });
  });

  it("lists a client's hotel agreements only, while Sales and Finance list them all", async () => {
    const hotel = await draft("local:sm", hotelTypeId);
    const design = await draft("local:sm", designTypeId);
    const seen = await listedIds("local:ht");
    expect(seen).toContain(hotel);
    expect(seen).not.toContain(design);
    for (const subject of ["local:sm", "local:admin", "local:fa"]) {
      expect(await listedIds(subject), subject).toEqual(expect.arrayContaining([hotel, design]));
    }
  });

  it("refuses to draft another service, as it refuses a service that does not exist", async () => {
    const count = () => prisma.serviceAgreement.count({ where: { accountId } });
    const before = await count();
    const design = await post("local:ht", AGREEMENTS, draftBody(designTypeId));
    const unknown = await post("local:ht", AGREEMENTS, draftBody(NO_SUCH_ID));
    expect(design.status).toBe(400);
    expect(unknown.status).toBe(400);
    expect(design.body.error.details).toEqual(unknown.body.error.details);
    expect(await count()).toBe(before);
  });

  it("offers the Hotel team the hotel services, and Sales the whole catalogue", async () => {
    const categories = async (subject: string): Promise<Set<string>> => {
      const types = await get(subject, "/crm/service-types");
      expect(types.status, subject).toBe(200);
      return new Set(types.body.data.items.map((type: { category: string }) => type.category));
    };
    expect(await categories("local:ht")).toEqual(new Set(["hotel_assistance"]));
    const all = await categories("local:sm");
    expect(all.has("hotel_assistance")).toBe(true);
    expect(all.has("design")).toBe(true);
  });

  it("opens nothing to anyone else: Finance still only reads, and the others see none", async () => {
    const body = draftBody(hotelTypeId);
    expect((await post("local:fa", AGREEMENTS, body)).status).toBe(403);
    for (const subject of ["local:pm", "local:cd", "local:client"]) {
      expect((await get(subject, AGREEMENTS)).status, subject).toBe(404);
      expect((await post(subject, AGREEMENTS, body)).status, subject).toBe(404);
    }
  });
});
