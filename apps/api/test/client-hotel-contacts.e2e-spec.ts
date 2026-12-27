import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { makeClientLogin, removeClientLogin, type ClientLogin } from "./client-login.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-HotelContacts";
const PREFIX = "e2e-hotel-contacts-";
/** Who AMPM speaks to at the hotel, each part unlike anything else in an answer. */
const CONTACT = {
  name: "Zubin Deskwalla",
  roleTitle: "Banqueting Overseer",
  email: "zubin.deskwalla@example.com",
  phone: "+911234567899",
};

/**
 * AC-05.8, AC-04.9 step 7: whom AMPM speaks to at a hotel is the team's to know (permission-matrix §4,
 * RESTRICTED-CONTACT). A client with a plan opens every page of theirs that shows a hotel, and no answer has the
 * contact's name, title, email or phone, nor a field that would hold one.
 */
describe("A hotel's contacts and the client (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let client: ClientLogin;
  let destination: { id: string; slug: string };
  const hotels: string[] = [];

  async function removeFixtures(): Promise<void> {
    await removeClientLogin(prisma, TAG);
    const ours = { slug: { startsWith: PREFIX } };
    await prisma.hotelContact.deleteMany({ where: { hotel: ours } });
    await prisma.hotel.deleteMany({ where: ours });
    await prisma.destination.deleteMany({ where: ours });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    client = await makeClientLogin(prisma, TAG);
    destination = await prisma.destination.create({
      data: { name: TAG, slug: `${PREFIX}place`, country: "India", status: "active" },
    });
    for (const name of ["One", "Two"]) {
      const slug = `${PREFIX}${name.toLowerCase()}`;
      const hotel = await prisma.hotel.create({
        data: {
          destinationId: destination.id,
          name: `${TAG} ${name}`,
          slug,
          status: "active",
          contacts: { create: { ...CONTACT, isPrimary: true } },
        },
      });
      hotels.push(hotel.id);
    }
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const as = async (
    subject: string,
    method: "get" | "post",
    path: string,
    body: object | undefined = undefined,
  ) => {
    const asked = request(app.getHttpServer())
      [method](path)
      .set("authorization", `Bearer ${await mint(subject)}`);
    const res = await (body ? asked.send(body) : asked);
    expect(res.status, `${path}: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.body.data;
  };

  it("AC-05.8: are in no answer a client gets, on any page that shows a hotel", async () => {
    const own = (method: "get" | "post", path: string, body?: object) =>
      as(client.subject, method, path, body);
    const plan = await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } });
    const { subscriptionId } = await own("post", "/crm/portal/subscriptions", { planId: plan.id });
    await own("post", "/crm/portal/complete-payment", { subscriptionId });

    const [one = "", two = ""] = hotels;
    const party = { dateFrom: "2028-03-10", dateTo: "2028-03-12", guestEstimate: 180 };
    const asked = await own("post", "/consultancy/enquiries", { hotelId: one, ...party });
    const answers = {
      saved: await own("post", `/hotels/${one}/save`),
      asked,
      hotel: await own("get", `/hotels/${one}`),
      list: await own("get", `/hotels?destinationId=${destination.id}`),
      shortlist: await own("get", "/hotels/saved"),
      comparison: await own("get", `/hotels/compare?ids=${one},${two}`),
      destinations: await own("get", "/hotels/destinations"),
      destination: await own("get", `/hotels/destinations/${destination.id}`),
      enquiries: await own("get", "/consultancy/enquiries"),
      enquiry: await own("get", `/consultancy/enquiries/${asked.enquiry.id}`),
    };
    expect(JSON.stringify(answers.hotel)).toContain(`${TAG} One`);
    for (const [page, answer] of Object.entries(answers)) {
      const text = JSON.stringify(answer);
      for (const part of Object.values(CONTACT)) expect(text, page).not.toContain(part);
      expect(text, page).not.toMatch(/"(contacts?|hotelContacts?|contactEmail|contactPhone)":/);
    }

    // The contact is there to be seen: whoever keeps the catalogue reads all of it.
    const staff = JSON.stringify(await as("local:admin", "get", `/hotels-admin/hotels/${one}`));
    for (const part of Object.values(CONTACT)) expect(staff).toContain(part);
  });
});
