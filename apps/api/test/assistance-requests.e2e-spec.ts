import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-Assist";
const PREFIX = "e2e-assist";
const REQUESTS = "/consultancy/assistance-requests";

/**
 * The full CP-07 request end to end (W5 slice 5c, D-227): the services on offer (included or chargeable,
 * never a fee); one request for several hotels kept as drafts, which staff never see, then sent as the
 * same enquiries; a draft discarded; reach and services checked before anything is written; a demo
 * prospect routed to Sales; and "help me choose" opening a Hotel-team chat about a destination.
 */
describe("Hotel assistance requests (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let planId: string;
  let sourceId: string;
  let saUserId: string;
  let destinationId: string;
  const hotels: string[] = [];
  let hotelInactiveId: string;

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => `Bearer ${token}`;
  const as = async (subject: string) => auth(await mint(subject));

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({ where: { name: { startsWith: TAG } } });
    const accountIds = accounts.map((a) => a.id);
    const conversations = await prisma.conversation.findMany({
      where: { accountId: { in: accountIds } },
    });
    const conversationIds = conversations.map((c) => c.id);
    const enquiries = await prisma.hotelEnquiry.findMany({
      where: { accountId: { in: accountIds } },
    });
    const enquiryIds = enquiries.map((e) => e.id);
    const leads = await prisma.lead.findMany({ where: { name: { startsWith: TAG } } });
    const leadIds = leads.map((l) => l.id);
    await prisma.notification.deleteMany({
      where: { entityId: { in: [...enquiryIds, ...leadIds, ...conversationIds] } },
    });
    await prisma.message.deleteMany({ where: { conversationId: { in: conversationIds } } });
    await prisma.conversation.deleteMany({ where: { id: { in: conversationIds } } });
    await prisma.hotelEnquiryEvent.deleteMany({ where: { enquiryId: { in: enquiryIds } } });
    await prisma.hotelEnquiry.deleteMany({ where: { id: { in: enquiryIds } } });
    await prisma.leadActivity.deleteMany({ where: { leadId: { in: leadIds } } });
    await prisma.subscription.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.payment.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    const users = await prisma.user.findMany({ where: { email: { startsWith: PREFIX } } });
    const userIds = users.map((u) => u.id);
    await prisma.notification.deleteMany({ where: { recipientId: { in: userIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  /** A client (or demo prospect, with an owned lead) on a fresh account; a client is subscribed. */
  async function provision(
    suffix: string,
    demo = false,
  ): Promise<{ subject: string; accountId: string; leadId: string | null }> {
    const leadId = demo
      ? (
          await prisma.lead.create({
            data: { sourceId, name: `${TAG} ${suffix} lead`, ownerUserId: saUserId },
          })
        ).id
      : null;
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${suffix}`, isDemo: demo, leadId, weddingDetailsAt: new Date() },
    });
    const subject = `local:${PREFIX}-${suffix}`;
    const user = await prisma.user.create({
      data: {
        userType: demo ? "demo" : "client",
        name: `${TAG} ${suffix}`,
        email: `${PREFIX}-${suffix}@example.com`,
        status: "active",
        identitySubject: subject,
      },
    });
    await prisma.accountContact.create({
      data: {
        accountId: account.id,
        name: `${TAG} ${suffix}`,
        relation: "primary",
        userId: user.id,
      },
    });
    if (!demo) await subscribe(subject);
    return { subject, accountId: account.id, leadId };
  }

  async function subscribe(subject: string): Promise<void> {
    const authorization = await as(subject);
    const purchase = await http()
      .post("/crm/portal/subscriptions")
      .set("authorization", authorization)
      .send({ planId })
      .expect(201);
    await http()
      .post("/crm/portal/complete-payment")
      .set("authorization", authorization)
      .send({ subscriptionId: purchase.body.data.subscriptionId })
      .expect(200);
  }

  const assistance = (hotelIds: string[], extra: Record<string, unknown> = {}) => ({
    hotelIds,
    services: ["availability_check", "negotiation"],
    details: { dateFrom: "2099-02-14", dateTo: "2099-02-16", guestEstimate: 150 },
    ...extra,
  });

  const send = async (subject: string, body: object, status = 201) =>
    http()
      .post(REQUESTS)
      .set("authorization", await as(subject))
      .send(body)
      .expect(status);

  async function hotel(suffix: string, status: "active" | "inactive" = "active"): Promise<string> {
    const row = await prisma.hotel.create({
      data: {
        destinationId,
        name: `${TAG} ${suffix}`,
        slug: `${PREFIX}-${suffix}`,
        descriptionClient: "A synthetic test hotel.",
        status,
      },
    });
    return row.id;
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    planId = (await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } })).id;
    sourceId = (await prisma.leadSource.findFirstOrThrow()).id;
    saUserId = (await prisma.user.findUniqueOrThrow({ where: { identitySubject: "local:admin" } }))
      .id;
    destinationId = (
      await prisma.destination.create({
        data: {
          name: `${TAG} Jaipur`,
          slug: `${PREFIX}-jaipur`,
          country: "India",
          status: "active",
        },
      })
    ).id;
    hotels.push(await hotel("amber"), await hotel("rambagh"), await hotel("samode"));
    hotelInactiveId = await hotel("closed", "inactive");
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("lists the hotel-assistance services, each included or chargeable, with no fee", async () => {
    const { subject } = await provision("lister");
    const res = await http()
      .get("/consultancy/assistance-services")
      .set("authorization", await as(subject))
      .expect(200);
    const items: { key: string; chargeable: boolean }[] = res.body.data.items;
    expect(items.find((s) => s.key === "availability_check")?.chargeable).toBe(false);
    expect(items.find((s) => s.key === "negotiation")?.chargeable).toBe(true);
    expect(items.some((s) => s.key === "design")).toBe(false);
    expect(Object.keys(items[0] ?? {}).sort()).toEqual(["chargeable", "key", "name"]);
  });

  it("names the services to staff who read enquiries, and to no one else on the team", async () => {
    const asked = async (who: string) => {
      const login = await http()
        .post("/auth/dev-login")
        .send({ email: `${who}@example.com` });
      const token = login.body.data.accessToken as string;
      return http().get("/consultancy/assistance-services").set("authorization", auth(token));
    };
    const sales = await asked("sales");
    expect(sales.status).toBe(200);
    expect(sales.body.data.items).toContainEqual(
      expect.objectContaining({ key: "negotiation", name: "Rate negotiation" }),
    );
    expect((await asked("creative")).status).toBe(404);
  });

  it("keeps drafts from staff, then sends the same enquiries, one per hotel", async () => {
    const { subject, accountId } = await provision("drafter");
    const [first = "", second = ""] = hotels;
    const draft = await send(subject, assistance([first, second], { asDraft: true }));
    const drafts = draft.body.data.items;
    expect(drafts.map((i: { enquiry: { status: string } }) => i.enquiry.status)).toEqual([
      "draft",
      "draft",
    ]);
    expect(drafts[0].enquiry.requestedServices).toEqual(["availability_check", "negotiation"]);
    const ids = drafts.map((i: { enquiry: { id: string } }) => i.enquiry.id);
    expect(await prisma.hotelEnquiryEvent.count({ where: { enquiryId: { in: ids } } })).toBe(0);
    expect(await prisma.notification.count({ where: { entityId: { in: ids } } })).toBe(0);

    const mine = await http()
      .get("/consultancy/enquiries")
      .set("authorization", await as(subject))
      .expect(200);
    expect(mine.body.data.items).toHaveLength(2);
    const staff = await http()
      .get(`/consultancy-admin/enquiries?accountId=${accountId}`)
      .set("authorization", await as("local:admin"))
      .expect(200);
    expect(staff.body.data.items).toHaveLength(0);
    await http()
      .get(`/consultancy-admin/enquiries/${ids[0]}`)
      .set("authorization", await as("local:admin"))
      .expect(404);

    const sent = await send(subject, assistance([first, second], { services: ["site_visit"] }));
    const items = sent.body.data.items;
    expect(items.map((i: { enquiry: { id: string } }) => i.enquiry.id)).toEqual(ids);
    expect(items[1].enquiry).toMatchObject({
      status: "submitted",
      requestedServices: ["site_visit"],
    });
    expect(items[1].existing).toBe(false);
    expect(await prisma.hotelEnquiryEvent.count({ where: { enquiryId: { in: ids } } })).toBe(2);
    // The Hotel team is told once the enquiries are sent, and not before (drafts are the client's own).
    expect(await prisma.notification.count({ where: { entityId: { in: ids } } })).toBeGreaterThan(
      0,
    );

    const again = await send(subject, assistance([second]));
    expect(again.body.data.items[0]).toMatchObject({ existing: true, enquiry: { id: ids[1] } });
  });

  it("discards only the client's own draft", async () => {
    const owner = await provision("discarder");
    const other = await provision("stranger");
    const [, , third = ""] = hotels;
    const res = await send(owner.subject, assistance([third], { asDraft: true }));
    const id: string = res.body.data.items[0].enquiry.id;
    const discard = async (subject: string, status: number) =>
      http()
        .delete(`/consultancy/enquiries/${id}/draft`)
        .set("authorization", await as(subject))
        .expect(status);

    await discard(other.subject, 404);
    await discard(owner.subject, 200);
    await discard(owner.subject, 404);

    const sent = await send(owner.subject, assistance([third]));
    const sentId: string = sent.body.data.items[0].enquiry.id;
    expect(sentId).not.toBe(id);
    await http()
      .delete(`/consultancy/enquiries/${sentId}/draft`)
      .set("authorization", await as(owner.subject))
      .expect(409);
  });

  it("writes nothing when a hotel is out of reach or a service is not offered", async () => {
    const { subject, accountId } = await provision("checker");
    const [first = ""] = hotels;
    await send(subject, assistance([first, hotelInactiveId]), 404);
    await send(subject, assistance([first], { services: ["design"] }), 400);
    await send(subject, assistance([first, first]), 400);
    expect(await prisma.hotelEnquiry.count({ where: { accountId } })).toBe(0);
  });

  it("refuses a stay that has already begun, sent or kept a draft, from a client or a demo (D-264)", async () => {
    const client = await provision("late");
    const demo = await provision("late-demo", true);
    const details = { dateFrom: "2020-02-14", dateTo: "2099-02-16", guestEstimate: 150 };
    for (const extra of [{ details }, { details, asDraft: true }]) {
      const refused = await send(client.subject, assistance(hotels.slice(0, 1), extra), 400);
      expect(refused.body.error.details[0].path).toBe("details.dateFrom");
    }
    await send(demo.subject, assistance(hotels.slice(0, 1), { details }), 400);
    expect(await prisma.hotelEnquiry.count({ where: { accountId: client.accountId } })).toBe(0);
  });

  it("routes a demo prospect's request to Sales, never an enquiry (P-7)", async () => {
    const demo = await provision("demo", true);
    const res = await send(demo.subject, assistance(hotels.slice(0, 2)));
    expect(res.body.data).toEqual({ kind: "routed_to_sales" });
    expect(await prisma.hotelEnquiry.count({ where: { accountId: demo.accountId } })).toBe(0);
  });

  it("opens a Hotel-team chat about a destination for help choosing (no hotel yet)", async () => {
    const { subject } = await provision("chooser");
    const open = async (body: Record<string, unknown>, status: number) =>
      http()
        .post("/chat/conversations")
        .set("authorization", await as(subject))
        .send({ subject: "Help me choose in Jaipur", body: "Feb 2027, 150 guests", ...body })
        .expect(status);

    const res = await open({ destinationId }, 201);
    expect(res.body.data).toMatchObject({ topic: "hotel", hotelId: null, hotelEnquiryId: null });
    await open({ destinationId: hotels[0] }, 404);
    await open({ destinationId, hotelId: hotels[0] }, 400);
    const ht = await http()
      .get(`/chat/conversations/${res.body.data.id}/messages`)
      .set("authorization", await as("local:ht"))
      .expect(200);
    expect(ht.body.data.items.length).toBeGreaterThan(0);
  });
});
