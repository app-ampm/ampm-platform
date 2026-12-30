import { randomUUID } from "node:crypto";

import type { ConversationPage } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = `E2E-ChatList ${randomUUID().slice(0, 8)}`;

/** The team's list of conversations: its pages, and finding one by the client's name. */
describe("The list of conversations (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    const ofThem = { account: { name: { startsWith: TAG } } };
    await prisma.conversation.deleteMany({ where: ofThem });
    await prisma.clientAccount.deleteMany({ where: { name: { startsWith: TAG } } });
    await app.close();
  });

  async function conversation(client: string, subject = "About the wedding"): Promise<string> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${client}`, status: "active" },
      select: { id: true },
    });
    const row = await prisma.conversation.create({
      data: { accountId: account.id, topic: "general", subject },
      select: { id: true },
    });
    return row.id;
  }

  async function list(query: Record<string, string | number>): Promise<ConversationPage> {
    const res = await request(app.getHttpServer())
      .get("/chat/conversations")
      .query(query)
      .set("authorization", `Bearer ${await mint("local:admin")}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data as ConversationPage;
  }

  it("shows each once, page by page, though several were written to in one millisecond", async () => {
    const ids = [await conversation("One"), await conversation("Two"), await conversation("Three")];
    // Later than any other, so that they are the first of the whole list; microseconds apart, as SQL writes them.
    for (const [index, id] of ids.entries()) {
      const at = `2099-01-01 10:00:00.0005${index}0+00`;
      await prisma.$executeRaw`UPDATE conversations SET last_message_at = ${at}::timestamptz WHERE id = ${id}::uuid`;
    }
    const seen: string[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 3; page += 1) {
      const found: ConversationPage = await list({ limit: 1, ...(cursor ? { cursor } : {}) });
      seen.push(...found.items.map(({ id }) => id));
      cursor = found.nextCursor;
    }
    expect(seen.toSorted()).toEqual(ids.toSorted());
  });

  it("finds a client's by their name or by what it is about, whatever its state", async () => {
    const kapoor = await conversation("Kapoor and Mehta");
    const shah = await conversation("Shah", "Rooms for the Kapoors' friends");
    await conversation("Iyer");
    await prisma.conversation.update({ where: { id: shah }, data: { status: "closed" } });
    const found = async (query: Record<string, string>) =>
      (await list({ ...query, limit: 100 })).items.map(({ id }) => id);
    expect(await found({ status: "all", q: `${TAG} kapoor` })).toEqual([kapoor]);
    const named = await found({ status: "all", q: "kapoor" });
    expect(named).toEqual(expect.arrayContaining([kapoor, shah]));
    expect(await found({ q: "kapoor" })).not.toContain(shah);
    expect(await found({ status: "all", q: `${TAG} nobody` })).toEqual([]);
  });
});
