import { describe, expect, it } from "vitest";

import { chatReadNotice, chatRoomRequest, chatSocketAck } from "./chat-socket.js";

const ID = "018f0000-0000-7000-8000-000000000001";

describe("the chat socket contracts", () => {
  it("take a conversation id and nothing else to join", () => {
    expect(chatRoomRequest.parse({ conversationId: ID })).toEqual({ conversationId: ID });
    expect(chatRoomRequest.safeParse({ conversationId: ID, accountId: ID }).success).toBe(false);
    expect(chatRoomRequest.safeParse({ conversationId: "x" }).success).toBe(false);
  });

  it("say which side read and when", () => {
    const notice = { conversationId: ID, side: "client", readAt: "2027-01-02T03:04:05.000Z" };
    expect(chatReadNotice.parse(notice)).toEqual(notice);
  });

  it("answer done or the refusal", () => {
    expect(chatSocketAck.parse({ ok: true })).toEqual({ ok: true });
    const refused = { ok: false, error: { code: "not_found", message: "No such conversation" } };
    expect(chatSocketAck.parse(refused)).toEqual(refused);
  });
});
