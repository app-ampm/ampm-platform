import { randomUUID } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { makeClientLogin, removeClientLogin, type ClientLogin } from "./client-login.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-Stranger";
const OWNER = "local:client";
const SUBJECT = "E2E somebody else's";

/**
 * AC-12.2 on the pages a client opens by a number: what is another client's answers word for word as what isn't there
 * at all, so that nobody learns from an answer which numbers are taken.
 */
describe("What is somebody else's (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let stranger: ClientLogin;

  async function removeFixtures(): Promise<void> {
    await removeClientLogin(prisma, TAG);
    const ours = await prisma.conversation.findMany({ where: { subject: SUBJECT } });
    const ids = ours.map(({ id }) => id);
    await prisma.notification.deleteMany({ where: { entityId: { in: ids } } });
    await prisma.message.deleteMany({ where: { conversationId: { in: ids } } });
    await prisma.conversation.deleteMany({ where: { id: { in: ids } } });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    stranger = await makeClientLogin(prisma, TAG);
    const plan = await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } });
    await prisma.subscription.create({
      data: {
        accountId: stranger.accountId,
        planId: plan.id,
        status: "active",
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
  });
  afterAll(async () => {
    await switchWeddings(false);
    await removeFixtures();
    await app.close();
  });

  async function switchWeddings(weddings: boolean): Promise<void> {
    const value = weddings ? { weddings } : {};
    const path = "/admin/configurations/feature.flags";
    const admin = `Bearer ${await mint("local:admin")}`;
    await http().put(path).set("authorization", admin).send({ value }).expect(200);
  }
  const http = () => request(app.getHttpServer());
  const read = async (subject: string, path: string) =>
    http()
      .get(path)
      .set("authorization", `Bearer ${await mint(subject)}`);

  it("AC-12.2: answers as what doesn't exist: an enquiry, a chat and its messages", async () => {
    const enquiries = await read(OWNER, "/consultancy/enquiries");
    const enquiryId: string = enquiries.body.data.items[0].id;
    const opened = await http()
      .post("/chat/conversations")
      .set("authorization", `Bearer ${await mint(OWNER)}`)
      .send({ subject: SUBJECT, body: "Only us" });
    const chatId: string = opened.body.data.id;
    for (const [id, pathOf] of [
      [enquiryId, (one: string) => `/consultancy/enquiries/${one}`],
      [chatId, (one: string) => `/chat/conversations/${one}`],
      [chatId, (one: string) => `/chat/conversations/${one}/messages`],
    ] as const) {
      expect((await read(OWNER, pathOf(id))).status, pathOf(id)).toBe(200);
      const theirs = await read(stranger.subject, pathOf(id));
      const nobodys = await read(stranger.subject, pathOf(randomUUID()));
      expect([theirs.status, theirs.body], pathOf(id)).toEqual([404, nobodys.body]);
    }
  });

  it("AC-02.2: a client with a plan and no wedding meets no weddings at all, nor anything of one", async () => {
    const wedding = await prisma.weddingProject.findFirstOrThrow({
      where: {
        isDemo: false,
        account: { contacts: { some: { user: { identitySubject: OWNER } } } },
      },
    });
    await switchWeddings(true);
    expect((await read(OWNER, `/projects/weddings/${wedding.id}`)).status).toBe(200);
    expect((await read(OWNER, "/projects/weddings")).status).toBe(200);
    expect((await read(stranger.subject, "/projects/weddings")).status).toBe(404);
    for (const part of ["", "/budget", "/files", "/guests", "/menus", "/designs"]) {
      const theirs = await read(stranger.subject, `/projects/weddings/${wedding.id}${part}`);
      expect(theirs.status, part).toBe(404);
      expect(JSON.stringify(theirs.body)).not.toContain(wedding.name);
    }
  });
});
