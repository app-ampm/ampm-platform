import type { ConversationView } from "@ampm/core";

import { conversation } from "../chat/chat.fixtures";
import { consoleHref, parseConsoleView } from "./console-address";
import {
  inboxTitle,
  isOverdue,
  lateRule,
  longestWaitFirst,
  ownerLabel,
  rowMessage,
  rowTime,
  settledLabel,
  viewQuery,
  waitLabel,
  waitingFor,
  waitingLine,
  waitingMinutes,
} from "./console.format";

const NOW = new Date("2027-02-12T10:30:00.000Z");
const asked = (overrides: Partial<ConversationView>): ConversationView =>
  conversation({
    status: "open",
    assignee: null,
    lastMessage: { senderType: "client", body: "Hello?", createdAt: "2027-02-12T10:00:00.000Z" },
    lastMessageAt: "2027-02-12T10:00:00.000Z",
    ...overrides,
  });

describe("console.format", () => {
  it("reads the view from the address and asks the API for it", () => {
    expect(parseConsoleView("mine")).toBe("mine");
    expect(parseConsoleView(["unassigned"])).toBe("unassigned");
    expect(parseConsoleView("nonsense")).toBe("waiting");
    expect(viewQuery("waiting")).toEqual({ status: "open", limit: 100 });
    expect(viewQuery("unassigned")).toEqual({ status: "active", assignee: "none" });
    expect(viewQuery("closed")).toEqual({ status: "closed" });
    expect(consoleHref("waiting", "abc")).toEqual({
      pathname: "/chat/[id]",
      params: { id: "abc" },
    });
    expect(consoleHref("mine")).toEqual({ pathname: "/chat", params: { view: "mine" } });
  });

  it("counts the client's wait only while the conversation is AMPM's to answer", () => {
    expect(waitingMinutes(asked({}), NOW)).toBe(30);
    expect(waitingMinutes(asked({ status: "waiting_on_client" }), NOW)).toBeNull();
    expect(waitLabel(30)).toBe("30 min");
    expect(waitLabel(150)).toBe("2 h");
    expect(waitLabel(3 * 24 * 60)).toBe("3 d");
    expect(waitingFor(asked({}), NOW)).toBe("Waiting 30 minutes");
    const since = "2027-02-12T09:20:00.000Z";
    expect(waitingFor(asked({ lastMessageAt: since }), NOW)).toBe("Waiting 1 hour");
    expect(waitingFor(asked({ status: "closed" }), NOW)).toBeNull();
  });

  it("marks a chat nobody has taken once the client has waited the configured minutes", () => {
    expect(isOverdue(asked({}), NOW, 15)).toBe(true);
    expect(isOverdue(asked({}), NOW, 45)).toBe(false);
    expect(isOverdue(asked({ assignee: { id: "u", name: "Ritu" } }), NOW, 15)).toBe(false);
  });

  it("titles the inbox by how many wait, and says when a chat is late", () => {
    expect(inboxTitle(null)).toBe("Inbox");
    expect(inboxTitle(0)).toBe("Nobody’s waiting");
    expect(inboxTitle(4)).toBe("Four waiting");
    expect(inboxTitle(100, true)).toBe("100+ waiting");
    expect(waitingLine(null)).toBeNull();
    expect(waitingLine(0)).toBe("Nobody’s waiting for an answer");
    expect(waitingLine(1)).toBe("One is waiting for an answer");
    expect(waitingLine(100, true)).toBe("100+ are waiting for an answer");
    expect(lateRule(15)).toBe("Late after 15 minutes with nobody on it");
    expect(lateRule(1)).toBe("Late after a minute with nobody on it");
  });

  it("puts the longest wait first", () => {
    const older = asked({ id: "older", lastMessageAt: "2027-02-12T08:00:00.000Z" });
    const newer = asked({ id: "newer" });
    expect(longestWaitFirst([newer, older]).map(({ id }) => id)).toEqual(["older", "newer"]);
  });

  it("says in a row how long, who has it, whose turn it is, and who spoke last", () => {
    expect(rowTime(asked({}), NOW)).toBe("30 min");
    expect(ownerLabel(asked({}))).toBe("No owner");
    expect(ownerLabel(asked({ assignee: { id: "u", name: "Ritu Kapoor" } }))).toBe("With Ritu");
    expect(settledLabel(asked({}))).toBeNull();
    expect(settledLabel(asked({ status: "waiting_on_client" }))).toBe("Answered");
    expect(settledLabel(asked({ status: "closed" }))).toBe("Closed");
    const createdAt = "2027-02-12T10:00:00.000Z";
    expect(rowMessage(asked({}))).toBe("Hello?");
    expect(
      rowMessage(asked({ lastMessage: { senderType: "staff", body: "Yes.", createdAt } })),
    ).toBe("AMPM: Yes.");
    expect(rowMessage(asked({ lastMessage: null, subject: "Rooms" }))).toBe("Rooms");
  });
});
