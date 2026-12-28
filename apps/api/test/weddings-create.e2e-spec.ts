import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { WEDDING_CODE } from "@ampm/core";

import { startWeddings, WEDDINGS, YEAR, type WeddingsSuite } from "./weddings-suite.js";

const TAG = "E2E-WeddingsCreate";

/**
 * Creating a wedding (TW-31, AC-06.1) end to end: the least it needs, its code, the client's records it
 * takes with it, who joins its team, and what is refused. Nothing is made and nothing is linked when any
 * part of a request does not hold.
 */
describe("Creating a wedding (e2e)", () => {
  let suite: WeddingsSuite;
  let pm: string;

  beforeAll(async () => {
    suite = await startWeddings(TAG);
    pm = await suite.userId("local:pm");
  });
  afterAll(async () => suite.close());
  afterEach(async () => {
    // Each test links the accounts' records afresh.
    const account = { name: { startsWith: TAG } };
    const { prisma, accountId, otherAccountId } = suite;
    const accounts = { accountId: { in: [accountId, otherAccountId] } };
    await prisma.savedHotel.deleteMany({ where: { account } });
    await prisma.bookingMilestone.deleteMany({ where: { enquiry: accounts } });
    await prisma.hotelEnquiry.deleteMany({ where: accounts });
  });

  const made = () => suite.prisma.weddingProject.count({ where: { name: { startsWith: TAG } } });
  const team = (projectId: string) =>
    suite.prisma.projectMember.findMany({
      where: { projectId },
      select: { userId: true, projectRole: true, status: true },
      orderBy: { projectRole: "asc" },
    });
  const create = (subject: string, body: object) => suite.call(subject, "post", WEDDINGS, body);
  const paths = (res: { body: { error: { details: { path: string }[] } } }) =>
    res.body.error.details.map((detail) => detail.path).sort();

  it("makes one from the least it needs, takes the client's records with it, and puts the lead on it (AC-06.1)", async () => {
    const { accountId, otherAccountId, prisma } = suite;
    const saved = [
      await suite.savedHotel(accountId, "lake-pavilion-udaipur"),
      await suite.savedHotel(accountId, "rose-fort-jaipur"),
    ];
    const enquiry = await suite.enquiry(accountId, "lake-pavilion-udaipur");
    const draft = await suite.enquiry(accountId, "rose-fort-jaipur", "draft");
    const agreement = await suite.agreement(accountId);
    const cancelled = await suite.agreement(accountId, "cancelled");
    const others = await suite.savedHotel(otherAccountId, "lake-pavilion-udaipur");

    const res = await create("local:admin", await suite.minimal("Minimal"));
    expect(res.status).toBe(201);
    const { projectId, code, linked } = res.body.data;
    expect(code).toMatch(WEDDING_CODE);
    expect(code).toContain(`AMPM-${new Date().getUTCFullYear()}-`);
    expect(linked).toEqual({
      savedHotels: 2,
      enquiries: 1,
      serviceAgreements: 1,
      bookingMilestones: 1,
    });

    const row = await prisma.weddingProject.findUniqueOrThrow({ where: { id: projectId } });
    expect(row).toMatchObject({
      status: "setup",
      datesTentative: true,
      timezone: "Asia/Kolkata",
      currency: "INR",
      isDemo: false,
      guestEstimate: null,
    });
    const onIt = { where: { projectId }, select: { id: true } };
    expect((await prisma.savedHotel.findMany(onIt)).map(({ id }) => id).sort()).toEqual(
      saved.sort(),
    );
    expect(await prisma.hotelEnquiry.findMany(onIt)).toEqual([{ id: enquiry }]);
    expect(await prisma.serviceAgreement.findMany(onIt)).toEqual([{ id: agreement }]);
    expect(await prisma.bookingMilestone.count({ where: { projectId } })).toBe(1);
    // The client's unsent draft is their own, a cancelled agreement is void, and others' stay others'.
    const left = await prisma.hotelEnquiry.findUniqueOrThrow({ where: { id: draft } });
    expect(left.projectId).toBeNull();
    const void_ = await prisma.serviceAgreement.findUniqueOrThrow({ where: { id: cancelled } });
    expect(void_.projectId).toBeNull();
    const theirs = await prisma.savedHotel.findUniqueOrThrow({ where: { id: others } });
    expect(theirs.projectId).toBeNull();

    // A Super Admin reaches every wedding, so only the lead joins.
    expect(await team(projectId)).toEqual([
      { userId: pm, projectRole: "project_lead", status: "active" },
    ]);
    const audited = await prisma.auditEvent.findFirstOrThrow({
      where: { entityType: "wedding_project", entityId: projectId },
    });
    expect(audited).toMatchObject({ action: "create", projectId });
    expect(audited.afterJson).toMatchObject({ code, linked: { enquiryIds: [enquiry] } });
  });

  it("gives each wedding its own code", async () => {
    const codes = await Promise.all(
      ["One", "Two", "Three"].map(async (name) => {
        const res = await create("local:sm", await suite.minimal(name));
        expect(res.status).toBe(201);
        return res.body.data.code as string;
      }),
    );
    expect(new Set(codes).size).toBe(3);
  });

  it("takes only the records ticked, and leaves the rest for a second wedding", async () => {
    const { accountId, prisma } = suite;
    const ticked = await suite.savedHotel(accountId, "lake-pavilion-udaipur");
    const left = await suite.savedHotel(accountId, "rose-fort-jaipur");
    const enquiry = await suite.enquiry(accountId, "lake-pavilion-udaipur");
    const agreement = await suite.agreement(accountId);
    const link = { savedHotelIds: [ticked], enquiryIds: [], serviceAgreementIds: [] };

    // The main agreement comes along without being ticked with the rest.
    const extra = { link, primaryServiceAgreementId: agreement };
    const first = await create("local:admin", await suite.minimal("Ticked", extra));
    expect(first.status).toBe(201);
    expect(first.body.data.linked).toEqual({
      savedHotels: 1,
      enquiries: 0,
      serviceAgreements: 1,
      bookingMilestones: 0,
    });
    const row = await prisma.weddingProject.findUniqueOrThrow({
      where: { id: first.body.data.projectId },
    });
    expect(row.primaryServiceAgreementId).toBe(agreement);

    const second = await create("local:admin", await suite.minimal("Second"));
    expect(second.body.data.linked).toMatchObject({ savedHotels: 1, enquiries: 1 });
    const { projectId } = second.body.data;
    expect(await prisma.savedHotel.count({ where: { id: left, projectId } })).toBe(1);
    expect(await prisma.hotelEnquiry.count({ where: { id: enquiry, projectId } })).toBe(1);
  });

  it("refuses another client's record, and then makes no wedding and links nothing", async () => {
    const { accountId, otherAccountId, prisma } = suite;
    const mine = await suite.savedHotel(accountId, "lake-pavilion-udaipur");
    const theirs = await suite.savedHotel(otherAccountId, "rose-fort-jaipur");
    const theirAgreement = await suite.agreement(otherAccountId);
    const before = await made();
    const link = { savedHotelIds: [mine, theirs], enquiryIds: [], serviceAgreementIds: [] };
    const res = await create(
      "local:admin",
      await suite.minimal("Refused", { link, primaryServiceAgreementId: theirAgreement }),
    );
    expect(res.status).toBe(400);
    expect(paths(res)).toEqual(["link.savedHotelIds", "primaryServiceAgreementId"]);
    expect(await made()).toBe(before);
    const kept = await prisma.savedHotel.findUniqueOrThrow({ where: { id: mine } });
    expect(kept.projectId).toBeNull();
  });

  it("names every part that does not hold at once", async () => {
    const nowhere = "0192f3a0-7d3e-7b1a-9c2f-0000000000fe";
    const body = await suite.minimal("Faults", {
      accountId: suite.demoAccountId, // the demo's account is no client
      projectLeadUserId: await suite.userId("local:sm"), // Sales may not work a wedding
      destinationId: nowhere,
      primaryHotelId: nowhere,
      dateFrom: "2020-01-01",
      dateTo: "2020-01-02",
    });
    const res = await create("local:admin", body);
    expect(res.status).toBe(400);
    expect(paths(res)).toEqual([
      "accountId",
      "dateTo",
      "destinationId",
      "primaryHotelId",
      "projectLeadUserId",
    ]);
  });

  it("refuses dates out of order, a missing name and a paused client", async () => {
    const backwards = await suite.minimal("Backwards", { dateTo: `${YEAR}-11-01` });
    expect(paths(await create("local:admin", backwards))).toEqual(["dateTo"]);
    expect(paths(await create("local:admin", await suite.minimal("", { name: "  " })))).toEqual([
      "name",
    ]);
    const where = { id: suite.otherAccountId };
    await suite.prisma.clientAccount.update({ where, data: { status: "suspended" } });
    const paused = await suite.minimal("Paused", { accountId: suite.otherAccountId });
    const res = await create("local:admin", paused);
    await suite.prisma.clientAccount.update({ where, data: { status: "active" } });
    expect(res.body.error.details).toEqual([
      { path: "accountId", message: "This client's account is paused" },
    ]);
  });

  /** The client's lead, handed to a Project Manager or to nobody; null takes the lead away again. */
  const leadOf = async (accountId: string, ownerUserId: string | null) => {
    const { prisma } = suite;
    const { leadId } = await prisma.clientAccount.findUniqueOrThrow({ where: { id: accountId } });
    if (leadId) {
      await prisma.lead.update({ where: { id: leadId }, data: { ownerUserId } });
      return;
    }
    const { id: sourceId } = await prisma.leadSource.findFirstOrThrow();
    const lead = { create: { sourceId, name: `${TAG} lead`, ownerUserId } };
    await prisma.clientAccount.update({ where: { id: accountId }, data: { lead } });
  };

  /** Takes the Project Manager off the teams of the client's weddings. */
  const offTheirWeddings = (accountId: string) =>
    suite.prisma.projectMember.deleteMany({ where: { userId: pm, project: { accountId } } });

  it("lets a Project Manager make one for a client given to them, and for no other", async () => {
    const { accountId, otherAccountId } = suite;
    const refused = { path: "accountId", message: "Choose a client" };
    await offTheirWeddings(accountId);
    await leadOf(accountId, null);
    const none = await create("local:pm", await suite.minimal("Not given"));
    expect(none.status).toBe(400);
    expect(none.body.error.details).toEqual([refused]);

    await leadOf(accountId, pm);
    expect((await create("local:pm", await suite.minimal("Given"))).status).toBe(201);
    const other = await suite.minimal("Another's", { accountId: otherAccountId });
    expect((await create("local:pm", other)).body.error.details).toEqual([refused]);

    // The next wedding of a family they already work for is theirs to make, whoever owns the lead now.
    await leadOf(accountId, null);
    expect((await create("local:pm", await suite.minimal("Again"))).status).toBe(201);
    await offTheirWeddings(accountId);
    expect((await create("local:pm", await suite.minimal("No longer"))).status).toBe(400);
    expect((await create("local:admin", other)).status).toBe(201);
  });

  it("lets a Project Manager make one, who then reaches it as its lead or on its team", async () => {
    await leadOf(suite.accountId, pm);
    const own = await create("local:pm", await suite.minimal("PM leads"));
    expect(own.status).toBe(201);
    expect(await team(own.body.data.projectId)).toEqual([
      { userId: pm, projectRole: "project_lead", status: "active" },
    ]);

    const admin = await suite.userId("local:admin");
    const body = await suite.minimal("PM hands over", { projectLeadUserId: admin });
    const given = await create("local:pm", body);
    const { projectId } = given.body.data;
    expect(await team(projectId)).toEqual([
      { userId: admin, projectRole: "project_lead", status: "active" },
      { userId: pm, projectRole: "staff", status: "active" },
    ]);
    expect((await suite.call("local:pm", "get", `${WEDDINGS}/${projectId}`)).status).toBe(200);
  });

  it("refuses everyone the matrix does not let create one", async () => {
    const body = await suite.minimal("Not theirs");
    // Hotel and Finance read every wedding, so they learn they may not; the others see no wedding here.
    expect((await create("local:ht", body)).status).toBe(403);
    expect((await create("local:fa", body)).status).toBe(403);
    expect((await create("local:cd", body)).status).toBe(404);
    expect((await create("local:client", body)).status).toBe(404);
  });

  describe("what the create screen asks first", () => {
    const setup = (path: string, subject = "local:pm") =>
      suite.call(subject, "get", `${WEDDINGS}/setup/${path}`);

    const search = `accounts?search=${TAG.toLowerCase()}`;

    it("finds clients by name, never the demo's or a paused one", async () => {
      const where = { id: suite.otherAccountId };
      await suite.prisma.clientAccount.update({ where, data: { status: "suspended" } });
      const res = await setup(search, "local:admin");
      await suite.prisma.clientAccount.update({ where, data: { status: "active" } });
      expect(res.body.data.items).toEqual([{ id: suite.accountId, name: `${TAG} Sharma` }]);
      expect((await setup("accounts?search=a")).status).toBe(400);
    });

    it("finds a Project Manager the clients given to them, and Sales every one", async () => {
      const { accountId, otherAccountId } = suite;
      for (const id of [accountId, otherAccountId]) {
        await offTheirWeddings(id);
        await leadOf(id, null);
      }
      expect((await setup(search)).body.data.items).toEqual([]);
      expect((await setup(`accounts/${accountId}`)).status).toBe(404);

      await leadOf(accountId, pm);
      expect((await setup(search)).body.data.items).toEqual([
        { id: accountId, name: `${TAG} Sharma` },
      ]);
      expect((await setup(`accounts/${accountId}`)).status).toBe(200);
      expect((await setup(`accounts/${otherAccountId}`)).status).toBe(404);
      expect((await setup(search, "local:sm")).body.data.items).toHaveLength(2);
    });

    it("shows one client's rough dates and unlinked records, with no fee and no note", async () => {
      const { accountId } = suite;
      await leadOf(accountId, pm);
      const saved = await suite.savedHotel(accountId, "lake-pavilion-udaipur");
      const enquiry = await suite.enquiry(accountId, "lake-pavilion-udaipur");
      await suite.enquiry(accountId, "rose-fort-jaipur", "draft");
      await suite.agreement(accountId);
      const res = await setup(`accounts/${accountId}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        tentativeDateFrom: `${YEAR}-11-20`,
        tentativeDateTo: null,
        savedHotels: [{ id: saved, destinationName: "Udaipur" }],
        enquiries: [{ id: enquiry, status: "submitted", dateFrom: `${YEAR}-11-20` }],
      });
      for (const agreement of res.body.data.serviceAgreements) {
        expect(Object.keys(agreement).sort()).toEqual(["id", "serviceName", "status"]);
      }
      expect((await setup(`accounts/${suite.demoAccountId}`)).status).toBe(404);
    });

    it("lists who can lead: whoever may work a wedding, in name order", async () => {
      const names = (await setup("leads")).body.data.items.map(
        (item: { name: string }) => item.name,
      );
      expect(names).toEqual(expect.arrayContaining(["Asha Admin", "Priya Manager"]));
      for (const name of ["Sameer Sales", "Hema Hotels", "Farah Finance", "Chitra Creative"]) {
        expect(names).not.toContain(name);
      }
    });

    it("is only for those who may create one", async () => {
      expect((await setup("leads", "local:ht")).status).toBe(403);
      expect((await setup("accounts?search=sharma", "local:client")).status).toBe(404);
    });
  });
});
