import type { NestExpressApplication } from "@nestjs/platform-express";
import { SIGN_IN_ERRORS } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

/** Fixtures share this account-name prefix and contact-email prefix, so cleanup is self-contained. */
const TAG = "E2E-AcctSuspend";
const EMAIL_PREFIX = "e2e-acct-suspend";

/**
 * A client account's suspension end to end (W3 slice 3b, D-215): the Super Admin or Finance suspends
 * with a reason and lifts it; the account's logins lose their sessions and every request is refused
 * with the contact message until it is lifted; they are told by email and Sales in-app. Sales is
 * refused with a 403, a move the account's status rules out is a 409, and a demo cannot be suspended.
 */
describe("Client account suspension (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountIds = accounts.map((account) => account.id);
    const users = await prisma.user.findMany({
      where: { email: { startsWith: EMAIL_PREFIX } },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);
    await prisma.notification.deleteMany({
      where: { OR: [{ recipientId: { in: userIds } }, { entityId: { in: accountIds } }] },
    });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  async function provision(suffix: string, isDemo = false) {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${suffix}`, status: "active", isDemo },
      select: { id: true },
    });
    const subject = `local:${EMAIL_PREFIX}-${suffix}`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: `${TAG} ${suffix}`,
        email: `${EMAIL_PREFIX}-${suffix}@example.com`,
        status: "active",
        identitySubject: subject,
      },
      select: { id: true },
    });
    await prisma.accountContact.create({
      data: {
        accountId: account.id,
        name: `${TAG} ${suffix}`,
        relation: "primary",
        userId: user.id,
      },
    });
    return { accountId: account.id, subject, userId: user.id };
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const bearer = async (subject: string) => `Bearer ${await mint(subject)}`;

  const act = async (subject: string, id: string, verb: string, status: number, reason?: string) =>
    http()
      .post(`/crm/accounts/${id}/${verb}`)
      .set("authorization", await bearer(subject))
      .send(reason === undefined ? {} : { reason })
      .expect(status);

  const me = async (subject: string, status: number) =>
    http()
      .get("/me")
      .set("authorization", await bearer(subject))
      .expect(status);

  it("lets the Super Admin suspend with a reason: sessions end, requests are refused, the client is emailed", async () => {
    const { accountId, subject, userId } = await provision("sa");
    await me(subject, 200);
    const res = await act("local:admin", accountId, "suspend", 200, "Payment dispute");
    expect(res.body.data).toMatchObject({ status: "suspended", suspendReason: "Payment dispute" });
    expect(res.body.data.suspendedAt).toEqual(expect.any(String));

    const sessions = await prisma.session.findMany({ where: { userId } });
    expect(sessions.length).toBeGreaterThan(0);
    for (const session of sessions) expect(session.revokedReason).toBe("account_suspended");

    const refused = await me(subject, 401);
    expect(refused.body.error.message).toBe(SIGN_IN_ERRORS.accountSuspended);

    const email = await prisma.notification.findFirst({
      where: { recipientId: userId, templateKey: "client_account.suspended" },
    });
    // Asked for by WhatsApp (D-244); with no WhatsApp provider live it goes by email.
    expect(email?.channel).toBe("email");
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "client_account", entityId: accountId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.afterJson).toMatchObject({ status: "suspended", reason: "Payment dispute" });

    await act("local:admin", accountId, "suspend", 409, "Again");
  });

  it("lets Finance lift it back to the account's own status, and the client signs in again", async () => {
    const { accountId, subject, userId } = await provision("fa");
    await act("local:fa", accountId, "suspend", 200, "Cheque bounced");
    await me(subject, 401);
    const res = await act("local:fa", accountId, "reinstate", 200);
    expect(res.body.data).toMatchObject({
      status: "active",
      suspendedAt: null,
      suspendReason: null,
    });
    await me(subject, 200);
    const keys = (await prisma.notification.findMany({ where: { recipientId: userId } })).map(
      (row) => row.templateKey,
    );
    expect(keys).toEqual(
      expect.arrayContaining(["client_account.suspended", "client_account.reinstated"]),
    );
    await act("local:fa", accountId, "reinstate", 409);
  });

  it("tells Finance where an account stands and nothing else about it", async () => {
    const { accountId } = await provision("standing");
    await prisma.clientAccount.update({
      where: { id: accountId },
      data: { internalNotes: "Father decides", brideName: "Riya" },
    });
    const standing = async (as: string, status: number) =>
      request(app.getHttpServer())
        .get(`/crm/accounts/${accountId}/standing`)
        .set("authorization", await bearer(as))
        .expect(status);
    const expected = {
      id: accountId,
      name: `${TAG} standing`,
      status: "active",
      isDemo: false,
      suspendedAt: null,
      suspendReason: null,
    };
    expect((await standing("local:fa", 200)).body.data).toEqual(expected);
    // Pausing answers with the same few fields: Finance may not read the couple, contacts or notes.
    const paused = await act("local:fa", accountId, "suspend", 200, "Cheque bounced");
    expect(paused.body.data).toEqual({
      ...expected,
      status: "suspended",
      suspendedAt: expect.any(String),
      suspendReason: "Cheque bounced",
    });
    await standing("local:sm", 403);
    await standing("local:client", 404);
  });

  it("refuses Sales with a 403, a demo with a 409, and an unknown account with a 404", async () => {
    const { accountId, subject } = await provision("sm");
    await act("local:sm", accountId, "suspend", 403, "Not theirs to do");
    await me(subject, 200);
    const demo = await provision("demo", true);
    await act("local:admin", demo.accountId, "suspend", 409, "A demo");
    await act("local:admin", "0192f3a0-7d3e-7b1a-9c2f-00000000dead", "suspend", 404, "Nobody");
    await act("local:admin", accountId, "suspend", 400, "x");
  });
});
