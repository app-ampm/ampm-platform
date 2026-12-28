import { isUnpickedLead } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

/**
 * The staff dashboard (TW-01, D-233), end to end: each role gets the cards whose lists it may read and
 * null for the rest; a client is refused; and every count equals the rows of the filtered list its card
 * opens, read to the last page under the same caller's scope.
 */
describe("Staff dashboard (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  const get = async (subject: string, path: string) =>
    request(app.getHttpServer())
      .get(path)
      .set("authorization", `Bearer ${await mint(subject)}`);

  const dashboardOf = async (subject: string) => {
    const res = await get(subject, "/dashboard");
    expect(res.status).toBe(200);
    return res.body.data;
  };

  /** Every row of a cursor list, page by page. */
  async function rowsOf(subject: string, path: string): Promise<number> {
    let total = 0;
    let cursor: string | null = null;
    do {
      const at: string = cursor ? `${path}&cursor=${encodeURIComponent(cursor)}` : path;
      const res = await get(subject, at);
      expect(res.status).toBe(200);
      total += res.body.data.items.length;
      cursor = res.body.data.nextCursor;
    } while (cursor);
    return total;
  }

  it("gives each role the cards of the lists it may read", async () => {
    const shown = async (subject: string) =>
      Object.entries(await dashboardOf(subject))
        .filter(([, card]) => card !== null)
        .map(([key]) => key)
        .sort();
    expect(await shown("local:admin")).toEqual(["enquiries", "hotels", "leads", "subscriptions"]);
    expect(await shown("local:sm")).toEqual(["enquiries", "hotels", "leads", "subscriptions"]);
    expect(await shown("local:ht")).toEqual(["enquiries", "hotels", "leads"]);
    expect(await shown("local:fa")).toEqual(["enquiries", "hotels", "subscriptions"]);
    // A PM's card counts the enquiries of their own weddings, as their list shows them (D-306).
    expect(await shown("local:pm")).toEqual(["enquiries", "hotels", "leads"]);
    expect((await dashboardOf("local:pm")).enquiries.waiting).toBe(
      await rowsOf("local:pm", "/consultancy-admin/enquiries?waiting=ampm&limit=100"),
    );
  });

  it("refuses a client", async () => {
    expect((await get("local:client", "/dashboard")).status).toBe(403);
  });

  it("counts what each card's list shows", async () => {
    const card = await dashboardOf("local:admin");
    expect(card.enquiries.waiting).toBe(
      await rowsOf("local:admin", "/consultancy-admin/enquiries?waiting=ampm&limit=100"),
    );
    expect(card.enquiries.hotelReplied).toBe(
      await rowsOf(
        "local:admin",
        "/consultancy-admin/enquiries?status=response_received&limit=100",
      ),
    );
    expect(card.subscriptions.expiring).toBe(
      await rowsOf("local:admin", "/crm/reports/subscriptions?status=expiring&limit=100"),
    );
    expect(card.subscriptions.noticeDays).toBeGreaterThan(0);
    const staleListed = await rowsOf(
      "local:admin",
      "/hotels-admin/hotels?freshness=stale&status=active&limit=100",
    );
    expect(card.hotels.staleRates).toBe(staleListed);
    const leads = await prisma.lead.findMany({
      where: { deletedAt: null },
      select: { status: true, ownerUserId: true },
    });
    expect(card.leads.new).toBe(
      leads.filter((lead) => lead.status === "new" || isUnpickedLead(lead)).length,
    );
    expect(card.leads.newThisWeek).toBeLessThanOrEqual(card.leads.new);
  });

  it("counts a lead whose demo opened by itself until somebody takes it (D-442)", async () => {
    const admin = await prisma.user.findFirstOrThrow({ where: { email: "admin@example.com" } });
    const source = await prisma.leadSource.findFirstOrThrow();
    const counted = async () => (await dashboardOf("local:admin")).leads.new;
    const before = await counted();
    const { id } = await prisma.lead.create({
      data: { name: "E2E-Dashboard In the demo", status: "demo_accessed", sourceId: source.id },
    });
    try {
      expect(await counted()).toBe(before + 1);
      await prisma.lead.update({ where: { id }, data: { ownerUserId: admin.id } });
      expect(await counted()).toBe(before);
    } finally {
      await prisma.lead.delete({ where: { id } });
    }
  });

  it("lists only hotels with a live stale rate card under freshness=stale", async () => {
    const res = await get("local:admin", "/hotels-admin/hotels?freshness=stale&limit=100");
    const ids: string[] = res.body.data.items.map((hotel: { id: string }) => hotel.id);
    for (const hotelId of ids) {
      const stale = await prisma.hotelRateCard.count({
        where: { hotelId, status: "stale", deletedAt: null },
      });
      expect(stale).toBeGreaterThan(0);
    }
  });
});
