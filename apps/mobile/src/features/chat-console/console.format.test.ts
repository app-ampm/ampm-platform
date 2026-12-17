import type { ConversationView } from "@ampm/core";

import { conversation } from "../chat/chat.fixtures";
import {
  consoleHref,
  isOverdue,
  parseConsoleView,
  queueChip,
  viewQuery,
  waitLabel,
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
    expect(parseConsoleView("nonsense")).toBe("active");
    expect(viewQuery("unassigned")).toEqual({ status: "active", assignee: "none" });
    expect(viewQuery("closed")).toEqual({ status: "closed" });
    expect(consoleHref("active", "abc")).toEqual({ pathname: "/chat/[id]", params: { id: "abc" } });
    expect(consoleHref("mine")).toEqual({ pathname: "/chat", params: { view: "mine" } });
  });

  it("counts the client's wait only while the conversation is AMPM's to answer", () => {
    expect(waitingMinutes(asked({}), NOW)).toBe(30);
    expect(waitingMinutes(asked({ status: "waiting_on_client" }), NOW)).toBeNull();
    expect(waitLabel(30)).toBe("30 min");
    expect(waitLabel(150)).toBe("2 h");
    expect(waitLabel(3 * 24 * 60)).toBe("3 d");
  });

  it("marks a conversation nobody holds once the client has waited the configured minutes", () => {
    expect(isOverdue(asked({}), NOW, 15)).toBe(true);
    expect(isOverdue(asked({}), NOW, 45)).toBe(false);
    expect(isOverdue(asked({ assignee: { id: "u", name: "Ritu" } }), NOW, 15)).toBe(false);
    expect(queueChip(asked({}), NOW, 15)).toEqual({ label: "Unanswered 30 min", tone: "danger" });
    expect(queueChip(asked({}), NOW, 45)).toEqual({ label: "Waiting 30 min", tone: "warning" });
    expect(queueChip(asked({ status: "closed" }), NOW, 15).label).toBe("Closed");
  });
});
