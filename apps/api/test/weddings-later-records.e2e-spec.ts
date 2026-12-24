import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type Login, startWeddings, WEDDINGS, type WeddingsSuite, YEAR } from "./weddings-suite.js";

const TAG = "E2E-Later";
const DAY_MS = 24 * 60 * 60 * 1000;
const STAFF_ENQUIRIES = "/consultancy-admin/enquiries";
const LAKE = "lake-pavilion-udaipur";
const HILL = "aravalli-retreat-udaipur";
const FORT = "rose-fort-jaipur";
const SANDS = "candolim-sands-goa";
const ASK = { dateFrom: `${YEAR}-11-20`, dateTo: `${YEAR}-11-22`, guestEstimate: 200 };

/**
 * What a client starts once their wedding is there (D-347). Creating a wedding takes the records the client
 * had by then; an enquiry, a saved hotel or an agreement made afterwards joins it by itself when there is
 * one wedding it can mean, and by hand when there are several, or when it was left out.
 */
describe("A client's records made after their wedding (e2e)", () => {
  let suite: WeddingsSuite;
  let bride: Login;
  let first = "";
  const hotels = new Map<string, string>();
  const hotel = (slug: string): string => hotels.get(slug) ?? "";

  const create = async (name: string): Promise<string> => {
    const body = await suite.minimal(name, {
      link: { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] },
    });
    const res = await suite.call("local:admin", "post", WEDDINGS, body);
    expect(res.status).toBe(201);
    return res.body.data.projectId;
  };
  const enquiryOf = (id: string) =>
    suite.prisma.hotelEnquiry.findUniqueOrThrow({ where: { id }, include: { milestones: true } });
  const ask = (slug: string) =>
    suite.call(bride.subject, "post", "/consultancy/enquiries", { hotelId: hotel(slug), ...ASK });
  const setStatus = (id: string, status: "planning" | "closed") =>
    suite.prisma.weddingProject.update({ where: { id }, data: { status } });
  /** Every test starts with no enquiry, saved hotel or agreement of the client's. */
  const forget = async (): Promise<void> => {
    const { prisma, accountId } = suite;
    await prisma.serviceAgreement.deleteMany({ where: { accountId } });
    await prisma.bookingMilestone.deleteMany({ where: { enquiry: { accountId } } });
    await prisma.hotelEnquiryEvent.deleteMany({ where: { enquiry: { accountId } } });
    await prisma.hotelEnquiry.deleteMany({ where: { accountId } });
    await prisma.savedHotel.deleteMany({ where: { accountId } });
  };

  beforeAll(async () => {
    suite = await startWeddings(TAG);
    const { prisma, accountId } = suite;
    for (const row of await prisma.hotel.findMany({ select: { id: true, slug: true } })) {
      hotels.set(row.slug, row.id);
    }
    first = await create("Asha & Dev");
    await setStatus(first, "planning");
    bride = await suite.family("bride", first);
    const plan = await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } });
    const now = Date.now();
    const days = { startsAt: new Date(now - DAY_MS), endsAt: new Date(now + 30 * DAY_MS) };
    await prisma.subscription.create({
      data: { accountId, planId: plan.id, status: "active", ...days },
    });
  });

  afterAll(async () => {
    await suite.prisma.subscription.deleteMany({ where: { accountId: suite.accountId } });
    await suite.close();
  });

  it("puts a family's new enquiry on their wedding, where its team finds it", async () => {
    const res = await ask(LAKE);
    expect(res.status).toBe(201);
    const { enquiry } = res.body.data;
    expect(enquiry.projectId).toBe(first);
    const listed = await suite.call("local:pm", "get", `${STAFF_ENQUIRIES}?projectId=${first}`);
    expect(listed.body.data.items.map((item: { id: string }) => item.id)).toEqual([enquiry.id]);
    await forget();
  });

  it("does so for each hotel of one request, and leaves a draft alone until it is sent", async () => {
    const send = (slugs: string[], asDraft: boolean) =>
      suite.call(bride.subject, "post", "/consultancy/assistance-requests", {
        hotelIds: slugs.map(hotel),
        services: ["negotiation"],
        details: ASK,
        asDraft,
      });
    const drafted = await send([LAKE], true);
    expect(drafted.status).toBe(201);
    expect(drafted.body.data.items[0].enquiry.projectId).toBeNull();
    const sent = await send([LAKE, HILL], false);
    const on = sent.body.data.items.map(
      ({ enquiry }: { enquiry: { projectId: string } }) => enquiry.projectId,
    );
    expect(on).toEqual([first, first]);
    await forget();
  });

  it("does so for an enquiry staff open for the client", async () => {
    const { accountId } = suite;
    const body = { accountId, requesterId: bride.userId, hotelId: hotel(FORT), ...ASK };
    const res = await suite.call("local:sm", "post", STAFF_ENQUIRIES, body);
    expect(res.status).toBe(201);
    expect((await enquiryOf(res.body.data.enquiryId)).projectId).toBe(first);
    await forget();
  });

  it("takes no new enquiry while the wedding is on hold, though a draft can be kept", async () => {
    const hold = { reason: "The family asked for time" };
    expect((await suite.call("local:pm", "post", `${WEDDINGS}/${first}/hold`, hold)).status).toBe(
      200,
    );
    const refused = await ask(LAKE);
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toContain("on hold");
    expect(await suite.prisma.hotelEnquiry.count({ where: { accountId: suite.accountId } })).toBe(
      0,
    );
    const draft = {
      hotelIds: [hotel(LAKE)],
      services: ["negotiation"],
      details: ASK,
      asDraft: true,
    };
    const kept = await suite.call(bride.subject, "post", "/consultancy/assistance-requests", draft);
    expect(kept.status).toBe(201);
    expect((await suite.call("local:pm", "post", `${WEDDINGS}/${first}/resume`)).status).toBe(200);
    await forget();
  });

  it("puts a hotel they save, and an agreement drafted for them, on the wedding too", async () => {
    const { prisma, accountId } = suite;
    await suite.call(bride.subject, "post", `/hotels/${hotel(LAKE)}/save`);
    const saved = await prisma.savedHotel.findFirstOrThrow({ where: { accountId } });
    expect(saved.projectId).toBe(first);
    const type = await prisma.serviceType.findUniqueOrThrow({
      where: { serviceKey: "negotiation" },
    });
    const draft = (hotelEnquiryId: string | null) =>
      suite.call("local:sm", "post", "/crm/service-agreements", {
        accountId,
        serviceTypeId: type.id,
        hotelEnquiryId,
        scopeText: "Negotiate the rooms",
        fee: { minor: 2_500_000, currency: "INR" },
        feeStructure: "fixed",
      });
    expect((await draft(null)).body.data.projectId).toBe(first);
    // One about an enquiry is where that enquiry is, even when that is nowhere.
    const older = await suite.enquiry(accountId, HILL);
    expect((await draft(older)).body.data.projectId).toBeNull();
    await forget();
  });

  it("guesses nothing with weddings switched off, or when their only wedding is over", async () => {
    await suite.switchTo(false);
    expect((await ask(LAKE)).body.data.enquiry.projectId).toBeNull();
    await suite.switchTo(true);
    await setStatus(first, "closed");
    expect((await ask(HILL)).body.data.enquiry.projectId).toBeNull();
    await setStatus(first, "planning");
    await forget();
  });

  it("with two weddings leaves the choice to the team, who add it by hand", async () => {
    const { accountId, otherAccountId, prisma } = suite;
    const second = await create("Mira & Kabir");
    const { id: asked } = (await ask(SANDS)).body.data.enquiry;
    expect((await enquiryOf(asked)).projectId).toBeNull();
    const older = await suite.enquiry(accountId, HILL);
    const saved = await suite.savedHotel(accountId, HILL);
    const agreement = await suite.agreement(accountId);
    const records = `${WEDDINGS}/${second}/records`;

    const open = await suite.call("local:pm", "get", records);
    expect(open.status).toBe(200);
    expect(open.body.data.enquiries.map(({ id }: { id: string }) => id).sort()).toEqual(
      [asked, older].sort(),
    );
    expect(open.body.data.savedHotels).toHaveLength(1);
    expect(open.body.data.serviceAgreements).toHaveLength(1);

    const choice = {
      savedHotelIds: [saved],
      enquiryIds: [older],
      serviceAgreementIds: [agreement],
    };
    const added = await suite.call("local:pm", "post", records, choice);
    expect(added.status).toBe(200);
    expect(added.body.data).toEqual({
      savedHotels: 1,
      enquiries: 1,
      serviceAgreements: 1,
      bookingMilestones: 1,
    });
    const row = await enquiryOf(older);
    expect([row.projectId, row.milestones[0]?.projectId]).toEqual([second, second]);
    expect((await enquiryOf(asked)).projectId).toBeNull();
    const audited = await prisma.auditEvent.findFirstOrThrow({
      where: { entityType: "wedding_project", entityId: second, action: "update" },
    });
    expect(audited.projectId).toBe(second);

    // Again, or another client's: refused by name, and nothing of the request is kept.
    const theirs = await suite.enquiry(otherAccountId, LAKE);
    for (const taken of [older, theirs]) {
      const body = { savedHotelIds: [], enquiryIds: [asked, taken], serviceAgreementIds: [] };
      const refused = await suite.call("local:pm", "post", records, body);
      expect(refused.status).toBe(400);
      expect(refused.body.error.details[0].path).toBe("enquiryIds");
      expect((await enquiryOf(asked)).projectId).toBeNull();
    }
  });

  it("lets only who may edit the wedding add to it, and nobody once it is closed", async () => {
    const records = `${WEDDINGS}/${first}/records`;
    const none = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };
    const creative = await suite.staff("creative", "creative", first);
    for (const subject of ["local:sm", creative.subject]) {
      expect((await suite.call(subject, "get", records)).status).toBeGreaterThanOrEqual(403);
      expect((await suite.call(subject, "post", records, none)).status).toBeGreaterThanOrEqual(403);
    }
    await setStatus(first, "closed");
    expect((await suite.call("local:pm", "post", records, none)).status).toBe(409);
    await setStatus(first, "planning");
  });
});
