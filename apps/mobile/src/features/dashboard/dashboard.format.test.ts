import type { StaffDashboard } from "@ampm/core";

import { conversation } from "../chat/chat.fixtures";
import {
  attentionCard,
  chatSummary,
  dashboardCards,
  dayEyebrow,
  greeting,
  type ChatSummary,
} from "./dashboard.format";

const NOW = new Date(2026, 10, 6, 9, 30);
const ALL_AREAS = { leads: true, enquiries: true, finance: true };

const DATA: StaffDashboard = {
  leads: { new: 6, newThisWeek: 2 },
  enquiries: { waiting: 5, hotelReplied: 1 },
  hotels: { staleRates: 3, maxAgeDays: 90 },
  subscriptions: { expiring: 4, noticeDays: 7 },
};

const minutesAgo = (minutes: number): string =>
  new Date(NOW.getTime() - minutes * 60_000).toISOString();

/** An open conversation whose last word is the client's, `minutes` ago, held by nobody. */
const waiting = (id: string, minutes: number) =>
  conversation({
    id,
    status: "open",
    assignee: null,
    lastMessage: { senderType: "client", body: "Is March free?", createdAt: minutesAgo(minutes) },
    lastMessageAt: minutesAgo(minutes),
  });

const NO_CHATS: ChatSummary = { waiting: [], overdue: 0, alertMinutes: 15, isFloor: false };

describe("dashboard.format (TW-01, D-233)", () => {
  it("dates and greets as T1 does", () => {
    expect(dayEyebrow(NOW)).toBe("Friday · 6 Nov 2026");
    expect(greeting(NOW, "Eva Mehta")).toBe("Good morning, Eva.");
    expect(greeting(new Date(2026, 10, 6, 14), "Eva")).toBe("Good afternoon, Eva.");
    expect(greeting(new Date(2026, 10, 6, 19), " ")).toBe("Good evening.");
  });

  it("counts the conversations waiting on AMPM, longest wait first, and those past the alert", () => {
    const answered = conversation({
      id: "018f0000-0000-7000-8000-0000000000e3",
      status: "open",
      lastMessage: { senderType: "staff", body: "Yes", createdAt: minutesAgo(5) },
    });
    const late = waiting("018f0000-0000-7000-8000-0000000000e1", 40);
    const recent = waiting("018f0000-0000-7000-8000-0000000000e2", 5);
    const summary = chatSummary([recent, answered, late], true, 15, NOW);
    expect(summary.waiting.map((item) => item.id)).toEqual([late.id, recent.id]);
    expect(summary).toMatchObject({ overdue: 1, alertMinutes: 15, isFloor: true });
  });

  it("builds a card per list the role reads, each opening its filtered list", () => {
    const cards = dashboardCards(DATA, NO_CHATS, ALL_AREAS);
    expect(cards.map((card) => [card.key, card.value, card.caption, card.href])).toEqual([
      ["leads", "6", "2 this week", "/leads?status=new"],
      ["enquiries", "5", "1 hotel reply to read", "/enquiries?stage=waiting"],
      ["chat", "0", "None past reply time", "/chat"],
      ["subscriptions", "4", "Within 7 days", "/finance?tab=expiring"],
    ]);
  });

  it("leaves out what the server withheld, what the areas hide, and chat without the console", () => {
    const pm: StaffDashboard = { ...DATA, enquiries: null, subscriptions: null };
    const keys = dashboardCards(pm, null, { ...ALL_AREAS, finance: false }).map((card) => card.key);
    expect(keys).toEqual(["leads"]);
    expect(
      dashboardCards(DATA, null, { leads: false, enquiries: true, finance: false }),
    ).toHaveLength(1);
  });

  it("golds one card: overdue chats, else enquiries waiting, else none", () => {
    expect(attentionCard(DATA, { ...NO_CHATS, overdue: 2 })).toBe("chat");
    expect(attentionCard(DATA, NO_CHATS)).toBe("enquiries");
    expect(
      attentionCard({ ...DATA, enquiries: { waiting: 0, hotelReplied: 0 } }, NO_CHATS),
    ).toBeNull();
  });
});
