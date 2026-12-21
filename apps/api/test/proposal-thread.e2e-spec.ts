import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { NestExpressApplication } from "@nestjs/platform-express";
import { STAFF_ROLES } from "@ampm/policy";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-PropThread";
const PREFIX = "e2e-propthread";
const OCTET = "application/octet-stream";
const PDF = Buffer.from("%PDF-1.4\n% E2E proposal\n%%EOF\n");

/**
 * W5 slice 5d (CP-10, D-228) end to end: the comment thread on a hotel proposal and its document. The
 * client and the Hotel team talk on a shared version and each side is told; Sales, who reads proposals
 * but holds no client-visible comment grant, another account and a draft are all absence; a decided
 * version's thread is closed. The document is attached to a draft only and reaches the client through a
 * minted link to their own shared proposal.
 */
describe("Proposal thread and document (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let storageDir: string;
  let planId: string;
  let hotelId: string;
  let htUserId: string;

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => `Bearer ${token}`;
  const ht = async () => auth(await mint(`local:${PREFIX}-ht`));
  const sm = async () => auth(await mint("local:sm"));
  const money = (minor: number) => ({ minor, currency: "INR" });

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountIds = accounts.map((a) => a.id);
    const enquiryIds = (
      await prisma.hotelEnquiry.findMany({
        where: { accountId: { in: accountIds } },
        select: { id: true },
      })
    ).map((e) => e.id);
    const proposalIds = (
      await prisma.hotelProposal.findMany({
        where: { enquiryId: { in: enquiryIds } },
        select: { id: true },
      })
    ).map((p) => p.id);
    await prisma.comment.deleteMany({ where: { entityId: { in: proposalIds } } });
    const documentWhere = { ownerId: { in: proposalIds } };
    await prisma.documentAccessLink.deleteMany({ where: { document: documentWhere } });
    await prisma.document.deleteMany({ where: documentWhere });
    await prisma.notification.deleteMany({
      where: { entityId: { in: [...enquiryIds, ...proposalIds] } },
    });
    await prisma.hotelProposalLine.deleteMany({ where: { proposalId: { in: proposalIds } } });
    await prisma.hotelProposal.deleteMany({ where: { id: { in: proposalIds } } });
    await prisma.hotelEnquiryEvent.deleteMany({ where: { enquiryId: { in: enquiryIds } } });
    await prisma.hotelEnquiry.deleteMany({ where: { id: { in: enquiryIds } } });
    await prisma.subscription.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.payment.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    const userIds = (
      await prisma.user.findMany({ where: { email: { startsWith: PREFIX } }, select: { id: true } })
    ).map((u) => u.id);
    await prisma.userRole.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.notification.deleteMany({ where: { recipientId: { in: userIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function user(suffix: string, userType: "client" | "staff"): Promise<string> {
    const row = await prisma.user.create({
      data: {
        userType,
        name: `${TAG} ${suffix}`,
        email: `${PREFIX}-${suffix}@example.com`,
        status: "active",
        identitySubject: `local:${PREFIX}-${suffix}`,
      },
      select: { id: true },
    });
    return row.id;
  }

  /** A subscriber with an enquiry at proposal_received; returns their token and the enquiry. */
  async function client(suffix: string): Promise<{ token: string; enquiryId: string }> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${suffix}`, status: "prospect", weddingDetailsAt: new Date() },
      select: { id: true },
    });
    const userId = await user(suffix, "client");
    await prisma.accountContact.create({
      data: { accountId: account.id, name: `${TAG} ${suffix}`, relation: "primary", userId },
    });
    const token = auth(await mint(`local:${PREFIX}-${suffix}`));
    const purchase = await http()
      .post("/crm/portal/subscriptions")
      .set("authorization", token)
      .send({ planId })
      .expect(201);
    await http()
      .post("/crm/portal/complete-payment")
      .set("authorization", token)
      .send({ subscriptionId: purchase.body.data.subscriptionId })
      .expect(200);
    const created = await http()
      .post("/consultancy/enquiries")
      .set("authorization", token)
      .send({ hotelId, dateFrom: "2099-02-14", dateTo: "2099-02-16", guestEstimate: 120 })
      .expect(201);
    const enquiryId = created.body.data.enquiry.id as string;
    for (const status of ["awaiting_hotel", "response_received", "proposal_received"]) {
      await http()
        .patch(`/consultancy-admin/enquiries/${enquiryId}/status`)
        .set("authorization", await ht())
        .send({ status })
        .expect(200);
    }
    return { token, enquiryId };
  }

  /** HT drafts a proposal (and shares it unless asked not to); returns its id. */
  async function proposal(enquiryId: string, share = true): Promise<string> {
    const created = await http()
      .post("/consultancy-admin/proposals")
      .set("authorization", await ht())
      .send({
        enquiryId,
        validUntil: "2099-01-31",
        clientTotal: money(5000000),
        internalTotal: money(4200000),
        lines: [],
      })
      .expect(201);
    const id = created.body.data.id as string;
    if (share) {
      await http()
        .post(`/consultancy-admin/proposals/${id}/share`)
        .set("authorization", await ht())
        .expect(200);
    }
    return id;
  }

  const comment = (path: string, token: string, body: string) =>
    http().post(`${path}/comments`).set("authorization", token).send({ body });
  const thread = (path: string, token: string) =>
    http().get(`${path}/comments`).set("authorization", token);
  const decide = (id: string, token: string, body: object) =>
    http()
      .post(`${clientPath(id)}/decision`)
      .set("authorization", token)
      .send(body);
  const clientPath = (id: string) => `/consultancy/proposals/${id}`;
  const staffPath = (id: string) => `/consultancy-admin/proposals/${id}`;

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "ampm-proposal-"));
    process.env["STORAGE_LOCAL_DIR"] = storageDir;
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    planId = (await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } })).id;
    const destination = await prisma.destination.create({
      data: { name: `${TAG} Jaipur`, slug: `${PREFIX}-jaipur`, country: "India", status: "active" },
      select: { id: true },
    });
    hotelId = (
      await prisma.hotel.create({
        data: {
          destinationId: destination.id,
          name: `${TAG} Fort`,
          slug: `${PREFIX}-fort`,
          descriptionClient: "A synthetic test hotel.",
          status: "active",
        },
        select: { id: true },
      })
    ).id;
    htUserId = await user("ht", "staff");
    const htRole = await prisma.role.findUniqueOrThrow({ where: { roleKey: STAFF_ROLES.HT.key } });
    await prisma.userRole.create({ data: { userId: htUserId, roleId: htRole.id } });
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
    await rm(storageDir, { recursive: true, force: true });
  });

  it("lets the client and the Hotel team talk on a shared version, telling the other side", async () => {
    const { token, enquiryId } = await client("talk");
    const id = await proposal(enquiryId);
    await comment(clientPath(id), token, "  Can the lawn take 150?  ").expect(201);
    expect(
      await prisma.notification.count({
        where: {
          recipientId: htUserId,
          templateKey: "proposal.comment_from_client",
          channel: "in_app",
        },
      }),
    ).toBe(1); // the enquiry has no owner yet, so the team hears
    const answer = await comment(staffPath(id), await ht(), "Yes, with the terrace.").expect(201);
    expect(answer.body.data.author).toEqual({ name: `${TAG} ht`, side: "ampm" });
    expect(
      await prisma.notification.count({
        where: { entityId: id, templateKey: "proposal.comment_from_ampm" },
      }),
    ).toBe(2); // in the app, and by email beside it (D-250)

    const kept = await thread(clientPath(id), token).expect(200);
    expect(
      kept.body.data.items.map((c: { body: string; author: { side: string } }) => [
        c.author.side,
        c.body,
      ]),
    ).toEqual([
      ["client", "Can the lawn take 150?"],
      ["ampm", "Yes, with the terrace."],
    ]);
    const staffThread = await thread(staffPath(id), await ht()).expect(200);
    expect(staffThread.body.data.items).toHaveLength(2);
  });

  it("is absence to Sales, another account, and on a draft; a blank comment is refused", async () => {
    const { token, enquiryId } = await client("absence");
    const other = await client("other");
    const id = await proposal(enquiryId);
    await thread(staffPath(id), await sm()).expect(404);
    await comment(staffPath(id), await sm(), "Hello").expect(404);
    await thread(clientPath(id), other.token).expect(404);
    await comment(clientPath(id), other.token, "Hello").expect(404);
    await comment(clientPath(id), token, "   ").expect(400);
    const draft = await proposal(other.enquiryId, false); // one live proposal per enquiry
    await comment(clientPath(draft), other.token, "Hello").expect(404);
    await comment(staffPath(draft), await ht(), "Not yet shared").expect(409);
  });

  it("puts what should change on the thread with the request, and takes it with no other answer", async () => {
    const { token, enquiryId } = await client("changes");
    const id = await proposal(enquiryId);
    await decide(id, token, { decision: "accepted", note: "Lovely" }).expect(400);
    await decide(id, token, { decision: "revision_requested", note: "Ten rooms fewer" }).expect(
      200,
    );
    const kept = await thread(staffPath(id), await ht()).expect(200);
    expect(kept.body.data.items).toMatchObject([
      { body: "Ten rooms fewer", author: { side: "client" } },
    ]);
    // Already answered: neither the answer nor its words are taken twice.
    await decide(id, token, { decision: "revision_requested", note: "And the terrace" }).expect(
      409,
    );
    await comment(clientPath(id), token, "And the terrace, if we can").expect(201);
  });

  it("closes a decided version's thread but keeps it to read", async () => {
    const { token, enquiryId } = await client("closed");
    const id = await proposal(enquiryId);
    await comment(clientPath(id), token, "Looks right").expect(201);
    await decide(id, token, { decision: "accepted" }).expect(200);
    await comment(clientPath(id), token, "One more thing").expect(409);
    await comment(staffPath(id), await ht(), "Thank you").expect(409);
    const kept = await thread(clientPath(id), token).expect(200);
    expect(kept.body.data.items).toHaveLength(1);
  });

  it("attaches the document to a draft only and serves it to the client through a minted link", async () => {
    const { token, enquiryId } = await client("doc");
    const other = await client("doc-other");
    const id = await proposal(enquiryId, false);
    const [salesToken, hotelToken] = [await sm(), await ht()];
    const attach = (as: string) =>
      http()
        .post(`${staffPath(id)}/document`)
        .set("authorization", as)
        .set("content-type", OCTET)
        .send(PDF);
    await attach(salesToken).expect(403); // Sales reads proposals, never writes them
    const attached = await attach(hotelToken).expect(200);
    expect(attached.body.data.documentId).toEqual(expect.any(String));
    await http()
      .post(`${staffPath(id)}/share`)
      .set("authorization", await ht())
      .expect(200);
    await attach(hotelToken).expect(409); // a shared version never changes

    const minted = await http()
      .post(`${clientPath(id)}/document/link`)
      .set("authorization", token)
      .expect(201);
    const url = minted.body.data.url as string;
    expect(url).toMatch(/^\/documents\/links\/[0-9a-f-]{36}\/[A-Za-z0-9_-]{43}$/);
    const download = await http().get(url).responseType("blob").expect(200);
    expect(Buffer.from(download.body).equals(PDF)).toBe(true);
    await http()
      .post(`${clientPath(id)}/document/link`)
      .set("authorization", other.token)
      .expect(404);
    await http()
      .post(`${staffPath(id)}/document/link`)
      .set("authorization", await sm())
      .expect(201); // reading is enough to open it
  });

  it("answers 404 for a link when no document is attached", async () => {
    const { token, enquiryId } = await client("nodoc");
    const id = await proposal(enquiryId);
    await http()
      .post(`${clientPath(id)}/document/link`)
      .set("authorization", token)
      .expect(404);
  });
});
