import type { ConversationRequest } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import { PM, SA, startRequests, type RequestsSuite } from "./requests-suite.js";
import type { Login } from "./weddings-suite.js";

/** A message in the chat becomes a tracked request (AC-37.2), and the chat approves nothing (AC-37.3) (D-321). */
describe("A chat's requests (e2e)", () => {
  let requests: RequestsSuite;
  let wedding: string;
  let other: string;
  /** On the first wedding, and on none. */
  let kiara: Login;
  let alone: Login;
  let guests: Login;

  beforeAll(async () => {
    requests = await startRequests("E2E-ChatReq");
    const { functions, suite } = requests;
    wedding = await functions.wedding("Kapoor");
    other = await functions.wedding("Shah");
    kiara = await suite.family("kiara", wedding);
    alone = await suite.family("alone");
    guests = await suite.staff("guests", "rsvp_team", wedding);
  });
  afterAll(async () => requests.suite.close());

  const chat = (...args: Parameters<RequestsSuite["at"]>) =>
    requests.suite.call(args[0], args[1], `/chat/conversations${args[2] ?? ""}`, args[3]);

  /** A conversation the client opens, with the message it begins with. */
  async function opened(who: Login, body: string, projectId: string | null = null) {
    const res = await chat(who.subject, "post", "", { subject: "Our wedding", body });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const id = res.body.data.id as string;
    // A client says what a chat is about from the wedding's own page; here it is set as each test needs it.
    await requests.suite.prisma.conversation.update({ where: { id }, data: { projectId } });
    const { id: messageId } = await requests.suite.prisma.message.findFirstOrThrow({
      where: { conversationId: id },
    });
    return { id, messageId };
  }
  const make = (subject: string, id: string, messageId: string, extra: object = {}) =>
    chat(subject, "post", `/${id}/requests`, { messageId, requestType: "question", ...extra });

  it("AC-37.2: a message becomes the client's tracked request, in their words, and says so in the thread", async () => {
    const { id, messageId } = await opened(kiara, "Can we have a jain menu on the first night?");
    const res = await make(SA, id, messageId, { projectId: wedding, topic: "money" });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const made = res.body.data as ConversationRequest;
    expect(made).toMatchObject({ messageId, status: "submitted" });
    const theirs = await requests.read(kiara, made.id);
    expect(theirs).toMatchObject({
      number: made.number,
      description: "Can we have a jain menu on the first night?",
      topic: "money",
      askedBy: { id: kiara.userId },
      isWrittenByAmpm: true,
      isFromChat: true,
      canWithdraw: true,
    });
    const { items } = (await chat(kiara.subject, "get", `/${id}/messages`)).body.data;
    expect(items[0]).toMatchObject({ senderType: "system" });
    expect(items[0].body).toContain(`request ${made.number}`);
    const lead = await requests.suite.userId(PM);
    expect(await requests.heard(lead, made.id)).toEqual(["request.sent"]);
    expect(await requests.heard(kiara.userId, made.id), "the chat told them").toEqual([]);
    expect((await auditsOf(requests.suite, id)).at(-1)).toMatchObject({
      afterJson: { messageId, clientRequestId: made.id },
    });
    // From here it is a request like any other: Flow 6.
    await requests.settle(made.id, "answered", "Yes, both nights");
    for (const who of [SA, kiara.subject]) {
      const links = (await chat(who, "get", `/${id}/requests`)).body.data.items;
      expect(links, who).toEqual([{ ...made, status: "answered" }]);
    }
  });

  it("makes one of a message once, even when two do it at the same moment", async () => {
    const { id, messageId } = await opened(kiara, "Is there a lift?", wedding);
    const both = await Promise.all([SA, PM].map((who) => make(who, id, messageId)));
    expect(both.map((res) => res.status).sort()).toEqual([201, 409]);
    const again = await make(SA, id, messageId);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe("This message is a request already");
    const made = await requests.suite.prisma.clientRequest.count({
      where: { projectId: wedding, description: "Is there a lift?" },
    });
    expect(made).toBe(1);
  });

  it("is done by whoever may change that conversation, and nobody who only reads it", async () => {
    const general = await opened(kiara, "Who do we ask about flowers?", wedding);
    expect((await make("local:fa", general.id, general.messageId)).status, "reads").toBe(403);
    expect((await make(guests.subject, general.id, general.messageId)).status).toBe(404);
    expect((await make(kiara.subject, general.id, general.messageId)).status, "the client").toBe(
      404,
    );
    expect((await make("local:sm", general.id, general.messageId)).status, "Sales").toBe(201);

    const { id, messageId } = await opened(kiara, "My aunt can’t come now", wedding);
    await requests.suite.prisma.conversation.update({ where: { id }, data: { topic: "guest" } });
    const res = await make(guests.subject, id, messageId, { topic: "guests" });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
  });

  it("goes to the wedding the chat names, else the one that is chosen, where its writer can follow it", async () => {
    const named = await opened(kiara, "Which gate do we use?", wedding);
    expect(faultsOf(await make(SA, named.id, named.messageId, { projectId: other }))).toEqual({
      projectId: "This conversation is about another wedding",
    });
    const weddings = (await chat(SA, "get", `/${named.id}/weddings`)).body.data.items;
    expect(weddings).toEqual([{ id: wedding, name: "E2E-ChatReq Kapoor" }]);

    const open = await opened(kiara, "Which hall do we use?");
    const choices = (await chat(SA, "get", `/${open.id}/weddings`)).body.data.items;
    expect(choices.map((choice: { id: string }) => choice.id).sort()).toEqual(
      [wedding, other].sort(),
    );
    expect(faultsOf(await make(SA, open.id, open.messageId))).toEqual({
      projectId: "Choose which wedding it’s for",
    });
    const notHers = await make(SA, open.id, open.messageId, { projectId: other });
    expect(notHers.status).toBe(409);
    expect(notHers.body.error.message).toContain("isn’t on that wedding");
    const { projectId } = await requests.suite.prisma.conversation.findUniqueOrThrow({
      where: { id: open.id },
    });
    expect(projectId, "the chat stays about no wedding").toBeNull();
  });

  it("takes only a message the client sent there", async () => {
    const one = await opened(kiara, "Hello", wedding);
    const two = await opened(kiara, "Hello again", wedding);
    const reply = await chat(SA, "post", `/${one.id}/messages`, { body: "Hello from AMPM" });
    for (const messageId of [two.messageId, reply.body.data.id as string]) {
      expect(faultsOf(await make(SA, one.id, messageId))).toHaveProperty("messageId");
    }
    const loner = await opened(alone, "Hello?");
    expect((await make(SA, loner.id, loner.messageId, { projectId: wedding })).status).toBe(409);
  });

  it("leaves a closed conversation closed", async () => {
    const { id, messageId } = await opened(kiara, "One last thing", wedding);
    const closedAt = new Date();
    await requests.suite.prisma.conversation.update({
      where: { id },
      data: { status: "closed", closedAt },
    });
    expect((await make(SA, id, messageId)).status).toBe(201);
    const after = await requests.suite.prisma.conversation.findUniqueOrThrow({ where: { id } });
    expect(after).toMatchObject({ status: "closed", closedAt });
  });

  it("shows a reader only the requests they may open", async () => {
    const { id, messageId } = await opened(kiara, "The hotel’s lifts are slow", wedding);
    await requests.suite.prisma.conversation.update({ where: { id }, data: { topic: "hotel" } });
    expect((await make("local:ht", id, messageId, { topic: "money" })).status).toBe(201);
    expect((await chat("local:ht", "get", `/${id}/requests`)).body.data.items).toEqual([]);
    expect((await chat(SA, "get", `/${id}/requests`)).body.data.items).toHaveLength(1);
  });

  it("is off with the weddings switch, and the chat itself answers as it did", async () => {
    const { id, messageId } = await opened(kiara, "Are you there?", wedding);
    await requests.suite.switchTo(false);
    try {
      expect((await make(SA, id, messageId)).status).toBe(404);
      expect((await chat(SA, "get", `/${id}/requests`)).status).toBe(404);
      expect((await chat(SA, "get", `/${id}/weddings`)).status).toBe(404);
      const read = await chat(SA, "get", `/${id}/messages`);
      expect(read.status).toBe(200);
      expect(Object.keys(read.body.data.items[0])).not.toContain("clientRequestId");
    } finally {
      await requests.suite.switchTo(true);
    }
  });

  it("AC-37.3: words in a chat, or keys slipped in beside them, say yes to nothing", async () => {
    const { id } = await opened(kiara, "Yes, approved!", wedding);
    const change = await requests.ask(kiara, wedding, { requestType: "change_request" });
    await requests.take(PM, change.id);
    const said = await chat(PM, "post", `/${id}/messages`, { body: "Approved, go ahead" });
    expect(said.status).toBe(201);
    for (const extra of [{ status: "accepted" }, { approvalId: change.id }, { decision: "yes" }]) {
      const res = await chat(PM, "post", `/${id}/messages`, { body: "Approved", ...extra });
      expect(res.status, JSON.stringify(extra)).toBe(400);
    }
    expect((await requests.read(kiara, change.id)).status).toBe("under_review");
  });
});
