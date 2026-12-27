import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { SubscriptionExpiryService } from "../src/modules/crm/subscriptions/subscription-expiry.service.js";
import { makeClientLogin, removeClientLogin } from "./client-login.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-RenewKeeps";
const PREFIX = "e2e-renew-keeps";
const DAY_MS = 24 * 60 * 60 * 1000;
const HOTELS = 6;

const PARTY = { dateFrom: "2028-02-10", dateTo: "2028-02-12", guestEstimate: 220 };

/**
 * AC-02.11: a plan that ran out is bought again. While it is over the hotels are closed; once the new one is
 * paid for, everything the client had is there again: the six hotels they saved and the two they asked AMPM about,
 * with their history. Nothing was deleted in between, and the new term runs one month from its own payment.
 */
describe("A plan bought again after it ended (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let bearer: string;
  let accountId: string;
  let planId: string;
  const hotelIds: string[] = [];

  async function removeFixtures(): Promise<void> {
    await removeClientLogin(prisma, TAG);
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: PREFIX } });
  }

  async function seedHotels(): Promise<void> {
    const destination = await prisma.destination.create({
      data: { name: TAG, slug: PREFIX, country: "India", status: "active" },
    });
    for (let n = 1; n <= HOTELS; n += 1) {
      const hotel = await prisma.hotel.create({
        data: {
          destinationId: destination.id,
          name: `${TAG} ${n}`,
          slug: `${PREFIX}-${n}`,
          status: "active",
        },
      });
      hotelIds.push(hotel.id);
    }
  }

  beforeAll(async () => {
    const api = await startApi();
    app = api.app;
    prisma = app.get(PrismaService);
    await removeFixtures();
    const client = await makeClientLogin(prisma, TAG);
    accountId = client.accountId;
    await seedHotels();
    planId = (await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } })).id;
    bearer = `Bearer ${await api.mint(client.subject)}`;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const call = (method: "get" | "post" | "delete", path: string, body?: object) => {
    const asked = request(app.getHttpServer())[method](path).set("authorization", bearer);
    return body ? asked.send(body) : asked;
  };
  const read = async (path: string) => (await call("get", path).expect(200)).body.data;
  const savedHotels = async (): Promise<string[]> => {
    const items: { hotel: { id: string } }[] = (await read("/hotels/saved?limit=50")).items;
    return items.map(({ hotel }) => hotel.id).sort();
  };

  /** Buys the plan and completes the stub payment; the new subscription's row. */
  async function buy() {
    const bought = await call("post", "/crm/portal/subscriptions", { planId }).expect(201);
    const subscriptionId: string = bought.body.data.subscriptionId;
    await call("post", "/crm/portal/complete-payment", { subscriptionId }).expect(200);
    return prisma.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
  }

  it("AC-02.11: opens the saved hotels and the enquiries again, with nothing lost in between", async () => {
    const first = await buy();
    for (const id of hotelIds) await call("post", `/hotels/${id}/save`).expect(201);
    const enquiries: string[] = [];
    for (const hotelId of hotelIds.slice(0, 2)) {
      const asked = await call("post", "/consultancy/enquiries", { hotelId, ...PARTY }).expect(201);
      enquiries.push(asked.body.data.enquiry.id);
    }
    const history = await Promise.all(enquiries.map((id) => read(`/consultancy/enquiries/${id}`)));

    // The month is over: the sweep ends the plan, and the hotels are closed to them.
    const over = new Date(Date.now() - DAY_MS);
    await prisma.subscription.update({ where: { id: first.id }, data: { endsAt: over } });
    await app.get(SubscriptionExpiryService).runSweep(new Date());
    // AC-02.7 and AC-32.2: the enquiries are read as before, and nothing new is asked, saved or taken off.
    const [hotelId = ""] = hotelIds;
    await call("get", `/hotels/${hotelId}`).expect(404);
    await call("get", "/hotels").expect(404);
    await call("post", `/hotels/${hotelId}/save`).expect(404);
    await call("delete", `/hotels/${hotelId}/save`).expect(404);
    await call("post", "/consultancy/enquiries", { hotelId, ...PARTY }).expect(404);
    expect(await Promise.all(enquiries.map((id) => read(`/consultancy/enquiries/${id}`)))).toEqual(
      history,
    );
    expect(await prisma.hotelEnquiry.count({ where: { accountId } })).toBe(enquiries.length);
    expect(await prisma.savedHotel.count({ where: { accountId, deletedAt: null } })).toBe(HOTELS);

    const second = await buy();
    expect(second.id).not.toBe(first.id);
    expect(second.status).toBe("active");
    const { startsAt, endsAt } = second;
    if (!startsAt || !endsAt) throw new Error("the new term has no dates");
    expect(Math.abs(Date.now() - startsAt.getTime())).toBeLessThan(60_000);
    const days = Math.round((endsAt.getTime() - startsAt.getTime()) / DAY_MS);
    expect(days).toBeGreaterThanOrEqual(28);
    expect(days).toBeLessThanOrEqual(31);

    expect(await savedHotels()).toEqual([...hotelIds].sort());
    await call("get", `/hotels/${hotelIds[0]}`).expect(200);
    expect(await Promise.all(enquiries.map((id) => read(`/consultancy/enquiries/${id}`)))).toEqual(
      history,
    );
  });
});
