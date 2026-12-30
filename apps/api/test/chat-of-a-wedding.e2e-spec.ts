import type { ConversationPage } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Prisma } from "../src/generated/prisma/client.js";
import { messageOf } from "./functions-suite.js";
import { PM, SA, startRequests, type RequestsSuite } from "./requests-suite.js";
import type { Login } from "./weddings-suite.js";

const DAY_MS = 86_400_000;
const daysFrom = (days: number): Date => new Date(Date.now() + days * DAY_MS);

/** What a family reaches of the chats about its wedding: as long as they read the wedding itself (Q23, D-448). */
describe("Chats about a wedding (e2e)", () => {
  let requests: RequestsSuite;
  let wedding: string;
  let kiara: Login;
  let dev: Login;
  let chatId: string;

  beforeAll(async () => {
    requests = await startRequests("E2E-ChatWed");
    wedding = await requests.functions.wedding("Kapoor");
    kiara = await requests.suite.family("kiara", wedding);
    dev = await requests.suite.family("dev", wedding);
    const res = await chat(kiara, "post", "", { ...WORDS, projectId: wedding });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    chatId = res.body.data.id;
  });
  beforeEach(() => stands({ status: "planning", closedAt: null, clientAccessUntil: null }));
  afterAll(async () => requests.suite.close());

  const WORDS = { subject: "Our hall", body: "Is it free the day before?" };
  const chat = (who: Login | string, method: "get" | "post", path = "", body?: object) =>
    requests.suite.call(
      typeof who === "string" ? who : who.subject,
      method,
      `/chat/conversations${path}`,
      body,
    );
  const stands = async (data: Prisma.WeddingProjectUncheckedUpdateInput): Promise<void> => {
    await requests.suite.prisma.weddingProject.update({ where: { id: wedding }, data });
  };
  const listed = async (who: Login): Promise<string[]> => {
    const res = await chat(who, "get", "?status=all");
    return (res.body.data as ConversationPage).items.map(({ id }) => id);
  };
  const send = (who: Login | string, body = "Thank you") =>
    chat(who, "post", `/${chatId}/messages`, { body });
  /** What each of the ways in answers: the conversation, its messages, and one more message. */
  const ways = async (who: Login): Promise<number[]> => {
    const answers = [
      await chat(who, "get", `/${chatId}`),
      await chat(who, "get", `/${chatId}/messages`),
      await send(who),
    ];
    return answers.map(({ status }) => status);
  };

  it.each([
    ["on hold", { status: "on_hold", statusBeforeHold: "planning", onHoldReason: "The date" }],
    [
      "closed, while they read it",
      { status: "closed", closedAt: daysFrom(-1), clientAccessUntil: daysFrom(1) },
    ],
  ] as const)("go on while the wedding is %s", async (_, data) => {
    await stands(data);
    expect(await listed(kiara)).toContain(chatId);
    expect(await ways(kiara)).toEqual([200, 200, 201]);
    expect((await send(PM)).status).toBe(201);
    await stands({ status: "planning", statusBeforeHold: null, onHoldReason: null });
  });

  it("aren't there once the time they read it is over, and a new one is", async () => {
    const over = {
      status: "closed",
      closedAt: daysFrom(-90),
      clientAccessUntil: daysFrom(-1),
    } as const;
    expect((await send(PM)).status).toBe(201);
    await stands(over);
    expect(await listed(kiara)).not.toContain(chatId);
    expect(await ways(kiara)).toEqual([404, 404, 404]);
    const unread = await chat(kiara, "get", "/unread");
    expect(unread.body.data).toEqual({ conversations: 0, messages: 0 });
    // The team keeps it, and isn't left writing to nobody.
    expect((await chat(SA, "get", `/${chatId}`)).status).toBe(200);
    const late = await send(PM);
    expect([late.status, messageOf(late)]).toEqual([
      409,
      "The family can’t read about this wedding any more. Start a new conversation with them",
    ]);
    const again = await chat(kiara, "post", "", {
      subject: "Our papers",
      body: "May we have them?",
    });
    expect(again.status, JSON.stringify(again.body)).toBe(201);
    expect(await listed(kiara)).toEqual([again.body.data.id]);
  });

  it("aren't there for somebody who was taken off the wedding, and are for the others", async () => {
    expect(await listed(dev)).toContain(chatId);
    await requests.suite.prisma.projectMember.updateMany({
      where: { projectId: wedding, userId: dev.userId },
      data: { status: "removed" },
    });
    expect(await listed(dev)).not.toContain(chatId);
    expect(await ways(dev)).toEqual([404, 404, 404]);
    expect(await ways(kiara)).toEqual([200, 200, 201]);
  });

  it("begin without the wedding where they are about an enquiry of one that is over", async () => {
    const { prisma, enquiry, accountId } = requests.suite;
    const hotelEnquiryId = await enquiry(accountId, "lake-pavilion-udaipur");
    await prisma.hotelEnquiry.update({
      where: { id: hotelEnquiryId },
      data: { projectId: wedding },
    });
    const about = async (): Promise<string | null> => {
      const res = await chat(kiara, "post", "", { ...WORDS, hotelEnquiryId });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      const { id } = res.body.data;
      const row = await prisma.conversation.findUniqueOrThrow({ where: { id } });
      expect(row).toMatchObject({ topic: "hotel", hotelEnquiryId });
      return row.projectId;
    };
    expect(await about()).toBe(wedding);
    await stands({ status: "closed", closedAt: daysFrom(-90), clientAccessUntil: daysFrom(-1) });
    expect(await about()).toBeNull();
  });
});
