import type { ChatMessageView, ConversationView } from "@ampm/core";

import {
  conversationChip,
  lastMessageLine,
  messageMeta,
  spokenSender,
  threadDays,
} from "./chat.format";

const message = (overrides: Partial<ChatMessageView>): ChatMessageView => ({
  id: "018f0000-0000-7000-8000-000000000001",
  conversationId: "018f0000-0000-7000-8000-0000000000aa",
  senderType: "staff",
  senderName: "Ritu Kapoor",
  mine: false,
  body: "Saturday works.",
  readAt: null,
  createdAt: new Date(2027, 1, 12, 11, 47).toISOString(),
  ...overrides,
});

describe("chat.format", () => {
  it("names a conversation's state as the client reads it", () => {
    expect(conversationChip("waiting_on_client")).toEqual({
      label: "AMPM replied",
      tone: "warning",
    });
    expect(conversationChip("open").label).toBe("Waiting for AMPM");
    expect(conversationChip("closed").label).toBe("Closed");
  });

  it("writes who said a message and when, and whether AMPM read the client's own", () => {
    expect(messageMeta(message({}))).toBe("Ritu · 11:47");
    expect(messageMeta(message({ mine: true, senderType: "client" }))).toBe("11:47 · Sent");
    expect(messageMeta(message({ mine: true, readAt: new Date().toISOString() }))).toBe(
      "11:47 · Read",
    );
    expect(messageMeta(message({ senderType: "system", senderName: null }))).toBe("AMPM · 11:47");
    expect(spokenSender(message({ mine: true }))).toBe("You said");
    expect(spokenSender(message({}))).toBe("Ritu said");
  });

  it("puts the thread oldest first, by day", () => {
    const now = new Date(2027, 1, 12, 15, 0);
    const today = message({ id: "b", createdAt: new Date(2027, 1, 12, 9, 0).toISOString() });
    const yesterday = message({ id: "a", createdAt: new Date(2027, 1, 11, 20, 0).toISOString() });
    expect(threadDays([today, yesterday], now)).toEqual([
      { label: "Yesterday", messages: [yesterday] },
      { label: "Today", messages: [today] },
    ]);
  });

  it("says who wrote last on the list row", () => {
    const base = { assignee: { id: "u", name: "Ritu Kapoor" } } as ConversationView;
    const last = { body: "Saturday works.", createdAt: "", senderType: "staff" as const };
    expect(lastMessageLine({ ...base, lastMessage: last })).toBe("Ritu: Saturday works.");
    expect(lastMessageLine({ ...base, lastMessage: { ...last, senderType: "client" } })).toBe(
      "You: Saturday works.",
    );
  });
});
