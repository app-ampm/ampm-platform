import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-OfferDay";
const PREFIX = "e2e-offerday";
const PROPOSALS = "/consultancy-admin/proposals";

/**
 * An offer reaches the client only while its valid-until day still stands (D-264): a passed day is
 * refused when the offer is drafted, edited or shared, and a revision of an expired offer has to be
 * given a later one first.
 */
describe("An offer's valid-until day (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let staff = "";
  let hotelId = "";
  let accountId = "";
  let requesterId = "";

  const http = () => request(app.getHttpServer());
  const post = (path: string, body: object = {}) =>
    http().post(path).set("authorization", staff).send(body);
  const edit = (id: string, body: object) =>
    http().patch(`${PROPOSALS}/${id}`).set("authorization", staff).send(body);
  const pass = (id: string) =>
    prisma.hotelProposal.update({ where: { id }, data: { validUntil: new Date("2020-01-31") } });

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({ where: { name: { startsWith: TAG } } });
    const ofAccounts = { accountId: { in: accounts.map((account) => account.id) } };
    const enquiries = await prisma.hotelEnquiry.findMany({ where: ofAccounts });
    const ofEnquiries = { enquiryId: { in: enquiries.map((row) => row.id) } };
    const proposals = await prisma.hotelProposal.findMany({ where: ofEnquiries });
    const ids = proposals.map((proposal) => proposal.id);
    await prisma.notification.deleteMany({ where: { entityId: { in: ids } } });
    await prisma.hotelProposalLine.deleteMany({ where: { proposalId: { in: ids } } });
    await prisma.hotelProposal.updateMany({
      where: { id: { in: ids } },
      data: { supersedesProposalId: null },
    });
    await prisma.hotelProposal.deleteMany({ where: { id: { in: ids } } });
    await prisma.hotelEnquiryEvent.deleteMany({ where: ofEnquiries });
    await prisma.hotelEnquiry.deleteMany({ where: ofAccounts });
    await prisma.clientAccount.deleteMany({ where: { name: { startsWith: TAG } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  /** A client's enquiry whose hotel has quoted, ready for AMPM's offer. */
  async function enquiry(): Promise<string> {
    const row = await prisma.hotelEnquiry.create({
      data: {
        accountId,
        hotelId,
        requestedByUserId: requesterId,
        status: "proposal_received",
        dateFrom: new Date("2099-02-14"),
        dateTo: new Date("2099-02-16"),
        guestEstimate: 120,
      },
    });
    return row.id;
  }

  const offer = (enquiryId: string, validUntil: string | null) => ({
    enquiryId,
    validUntil,
    clientTotal: { minor: 5_000_000, currency: "INR" },
    internalTotal: { minor: 4_200_000, currency: "INR" },
    lines: [],
  });

  beforeAll(async () => {
    const started = await startApi();
    app = started.app;
    prisma = app.get(PrismaService);
    await removeFixtures();
    staff = `Bearer ${await started.mint("local:ht")}`;
    const place = { name: `${TAG} Jaipur`, slug: `${PREFIX}-jaipur`, country: "India" };
    const destination = await prisma.destination.create({ data: { ...place, status: "active" } });
    const hotel = { name: `${TAG} Fort`, slug: `${PREFIX}-fort`, status: "active" as const };
    hotelId = (await prisma.hotel.create({ data: { ...hotel, destinationId: destination.id } })).id;
    accountId = (await prisma.clientAccount.create({ data: { name: `${TAG} account` } })).id;
    const person = {
      name: `${TAG} client`,
      email: `${PREFIX}@example.com`,
      status: "active" as const,
    };
    requesterId = (await prisma.user.create({ data: { ...person, userType: "client" } })).id;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("AC-18.2: takes no offer without the client's amount, and says that it is missing", async () => {
    const enquiryId = await enquiry();
    const { clientTotal: _left, ...rest } = offer(enquiryId, null);
    const refused = await post(PROPOSALS, rest).expect(400);
    expect(refused.body.error.details[0].path).toBe("clientTotal");
    expect(await prisma.hotelProposal.count({ where: { enquiryId } })).toBe(0);
    await prisma.hotelEnquiry.update({ where: { id: enquiryId }, data: { status: "closed" } });
  });

  it("refuses a passed day on a new offer and on a draft's edit, naming the field", async () => {
    const enquiryId = await enquiry();
    const refused = await post(PROPOSALS, offer(enquiryId, "2020-01-31")).expect(400);
    expect(refused.body.error.details[0].path).toBe("validUntil");
    const draft = await post(PROPOSALS, offer(enquiryId, "2099-01-31")).expect(201);
    await edit(draft.body.data.id, { validUntil: "2020-01-31" }).expect(400);
    await prisma.hotelEnquiry.update({ where: { id: enquiryId }, data: { status: "closed" } });
  });

  it("keeps a revision of an expired offer back until it has a later day, or none", async () => {
    const first = (await post(PROPOSALS, offer(await enquiry(), "2099-01-31")).expect(201)).body
      .data;
    await post(`${PROPOSALS}/${first.id}/share`).expect(200);
    await pass(first.id);
    const second = (await post(`${PROPOSALS}/${first.id}/revise`).expect(201)).body.data;
    expect(second.validUntil).toBe("2020-01-31");
    const held = await post(`${PROPOSALS}/${second.id}/share`).expect(409);
    expect(held.body.error.message).toContain("has passed");
    await edit(second.id, { validUntil: null }).expect(200);
    await post(`${PROPOSALS}/${second.id}/share`).expect(200);
  });
});
