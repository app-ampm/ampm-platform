import { randomInt, randomUUID } from "node:crypto";

import request from "supertest";
import { expect } from "vitest";

import {
  MemoryRateLimitStore,
  type RateLimitHit,
  RateLimitStore,
} from "../src/common/rate-limit/rate-limit.store.js";
import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

/** The limits, whose half minute between two codes a test can let go by. */
class PassingLimits extends RateLimitStore {
  private counts = new MemoryRateLimitStore();
  /** The day's codes to mobiles are used up, so that a code goes by email alone, as while nothing reaches a mobile. */
  isMobileUsedUp = false;

  letTimeGoBy(): void {
    this.counts = new MemoryRateLimitStore();
  }

  async hit(key: string, windowMs: number): Promise<RateLimitHit> {
    const hit = await this.counts.hit(key, windowMs);
    const isUsedUp = this.isMobileUsedUp && key === "demo_code:mobiles:day";
    return isUsedUp ? { ...hit, count: Number.MAX_SAFE_INTEGER } : hit;
  }
}

/** The addresses somebody gives: on the website's form the email and perhaps a mobile, to sign in one of the two. */
interface Contact {
  readonly phone?: string;
  readonly email?: string;
}

/** Everything a run made, by the name its people carry. */
async function removeNamed(prisma: PrismaService, tag: string): Promise<void> {
  const named = { name: { startsWith: tag } };
  const id = async (rows: Promise<{ id: string }[]>) => ({ in: (await rows).map((r) => r.id) });
  const select = { id: true } as const;
  const leadId = await id(prisma.lead.findMany({ where: named, select }));
  const accountId = await id(prisma.clientAccount.findMany({ where: named, select }));
  const userId = await id(prisma.user.findMany({ where: named, select }));
  await prisma.notification.deleteMany({ where: { entityId: leadId } });
  await prisma.demoRequest.deleteMany({ where: { leadId } });
  await prisma.session.deleteMany({ where: { userId } });
  await prisma.userDevice.deleteMany({ where: { userId } });
  await prisma.authToken.deleteMany({ where: { userId } });
  await prisma.accountContact.deleteMany({ where: { accountId } });
  await prisma.clientAccount.deleteMany({ where: { id: accountId } });
  await prisma.leadActivity.deleteMany({ where: { leadId } });
  await prisma.lead.updateMany({
    where: { id: leadId },
    data: { duplicateOfLeadId: null, convertedAccountId: null },
  });
  await prisma.lead.deleteMany({ where: { id: leadId } });
  await prisma.user.deleteMany({ where: { id: userId } });
}

/**
 * The API with the website's demo request as a visitor, the new prospect and Sales use it (D-442), for the suites about it.
 * The people of a suite carry its `tag`, by which `stop` takes them away again. The code comes back in the answer, as it
 * never does in production: the suite sets `CLIENT_OTP_SCREEN_ECHO` first.
 *
 *   const site = await startDemoRequests("E2E-DemoRequest");
 *   const { requestId, opened } = await site.open("Opens", { email: site.freshEmail() });
 */
export async function startDemoRequests(tag: string) {
  const limits = new PassingLimits();
  const { app, mint } = await startApi((builder) =>
    builder.overrideProvider(RateLimitStore).useValue(limits),
  );
  app.set("trust proxy", true);
  const prisma = app.get(PrismaService);
  await removeNamed(prisma, tag);
  let ipSeq = 0;

  const http = () => request(app.getHttpServer());
  const sm = async () => `Bearer ${await mint("local:sm")}`;
  const freshIp = () => `10.45.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;
  const post = (path: string, body: object = {}) =>
    http().post(path).set("X-Forwarded-For", freshIp()).send(body);
  const freshPhone = () => `+919${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;
  const freshBritish = () => `+447${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;
  const freshEmail = () => `e2e-demo-request-${randomUUID()}@example.com`;

  const ask = (name: string, contact: Contact, extra: object = {}) =>
    post("/crm/demo-requests", {
      ...{ name: `${tag} ${name}`, consentMarketing: true, botToken: "dev-bot-check" },
      ...contact,
      ...extra,
    });
  const verify = (requestId: string, code: string) =>
    post(`/crm/demo-requests/${requestId}/verify`, { code });
  const leadOf = async (requestId: string) =>
    (
      await prisma.demoRequest.findUniqueOrThrow({
        where: { id: requestId },
        include: { lead: true },
      })
    ).lead;

  /** A fresh mobile and a fresh email, as most people give. */
  const both = () => ({ phone: freshPhone(), email: freshEmail() });

  /** Asks and types the right code; answers the request and what it opened. */
  async function open(name: string, contact: Contact, extra: object = {}) {
    const asked = await ask(name, contact, extra);
    expect(asked.status).toBe(201);
    const { requestId, screenCode } = asked.body.data as { requestId: string; screenCode: string };
    const opened = await verify(requestId, screenCode);
    expect(opened.status).toBe(200);
    return { requestId, opened: opened.body.data as { outcome: string; entry?: string } };
  }

  /** The same person asks again later. */
  const reopenLater = (...args: Parameters<typeof open>) => {
    limits.letTimeGoBy();
    return open(...args);
  };

  /** Who somebody with this token is in the portal; the status alone says whether the session still lives. */
  const meOf = (token: string) => http().get("/me").set("authorization", `Bearer ${token}`);

  /** Signs in from the website's entry and answers who they are in the portal, and the session's token. */
  async function enter(entry: string | undefined) {
    const granted = await post("/auth/demo/enter", { entry });
    expect(granted.status).toBe(200);
    const token = granted.body.data.accessToken as string;
    const me = await meOf(token).expect(200);
    const { principal } = me.body.data as {
      principal: { type: string; userId: string; phone: string | null };
    };
    return { ...principal, token };
  }

  /** The code of a sign-in with this mobile or email; undefined when nobody signs in with it. */
  async function codeFor(address: Contact): Promise<string | undefined> {
    limits.letTimeGoBy();
    const asked = await post("/auth/client/code", address);
    expect(asked.status).toBe(200);
    return asked.body.data.screenCode as string | undefined;
  }

  /** What Sales does on a lead. */
  const sales = async (method: "post" | "patch", path: string, body: object = {}) =>
    http()
      [method](`/crm/leads${path && `/${path}`}`)
      .set("authorization", await sm())
      .send(body);

  /** The demo card of a lead, as Sales reads it. */
  const demoOf = async (leadId: string) =>
    (
      await http()
        .get(`/crm/leads/${leadId}/demo`)
        .set("authorization", await sm())
        .expect(200)
    ).body.data.demo;
  const notices = (leadId: string, templateKey: string) =>
    prisma.notification.count({ where: { entityId: leadId, templateKey } });

  return {
    ...{ app, prisma, limits, http, sm, post, freshPhone, freshBritish, freshEmail, both },
    ...{ ask, verify, open, reopenLater, enter, meOf, codeFor, sales, leadOf, demoOf, notices },
    stop: async (): Promise<void> => {
      await removeNamed(prisma, tag);
      await app.close();
    },
  };
}
