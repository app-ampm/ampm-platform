import type { ChatMessageView } from "@ampm/core";

import { conversation } from "./chat.fixtures";
import {
  answeringName,
  composerPlaceholder,
  conversationState,
  lastActivity,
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
    expect(conversationState("waiting_on_client")).toBe("AMPM replied");
    expect(conversationState("open")).toBe("Waiting for AMPM");
    expect(conversationState("closed")).toBe("Closed");
  });

  it("names whoever answers, or AMPM until someone has taken it", () => {
    const untaken = conversation({ assignee: null });
    expect(answeringName(conversation())).toBe("Ritu Kapoor");
    expect(answeringName(untaken)).toBe("AMPM");
    expect(answeringName(undefined)).toBe("AMPM");
    expect(composerPlaceholder(conversation(), false)).toBe("Message Ritu");
    expect(composerPlaceholder(untaken, false)).toBe("Message AMPM");
    expect(composerPlaceholder(conversation(), true)).toBe("Write a message");
  });

  it("writes who said a message and when, and whether AMPM read the client's own", () => {
    const mine = message({ mine: true, senderType: "client", senderName: "Ananya Mehra" });
    const read = { ...mine, readAt: new Date().toISOString() };
    expect(messageMeta(message({}))).toBe("Ritu, 11:47");
    expect(messageMeta(mine)).toBe("You, 11:47, sent");
    expect(messageMeta(read)).toBe("You, 11:47, read");
    expect(messageMeta(message({ senderType: "system", senderName: null }))).toBe("AMPM, 11:47");
    expect(spokenSender(message({ mine: true }))).toBe("You said");
    expect(spokenSender(message({}))).toBe("Ritu said");
  });

  it("names the writer among AMPM's own, since several of them may answer", () => {
    const own = message({ mine: true });
    expect(messageMeta(own, true)).toBe("Ritu, 11:47, sent");
    expect(messageMeta({ ...own, readAt: new Date().toISOString() }, true)).toBe(
      "Ritu, 11:47, read",
    );
    expect(spokenSender(own, true)).toBe("Ritu said");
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
    const last = { body: "Saturday works.", createdAt: "", senderType: "staff" as const };
    expect(lastMessageLine(conversation({ lastMessage: last }))).toBe("Ritu: Saturday works.");
    expect(lastMessageLine(conversation({ lastMessage: { ...last, senderType: "client" } }))).toBe(
      "You: Saturday works.",
    );
    expect(lastMessageLine(conversation({ lastMessage: null }))).toBe("");
  });

  it("says when it last moved: the time today, then the day", () => {
    const now = new Date(2027, 1, 12, 15, 0);
    const at = (day: number, hour: number) =>
      lastActivity(
        conversation({ lastMessageAt: new Date(2027, 1, day, hour, 5).toISOString() }),
        now,
      );
    expect(at(12, 9)).toBe("09:05");
    expect(at(11, 20)).toBe("Yesterday");
    expect(at(3, 9)).toBe("3 Feb");
  });
});
