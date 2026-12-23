import type { StaffDashboard } from "@ampm/core";

import { conversation } from "../chat/chat.fixtures";
import {
  attentionCard,
  chatSummary,
  dashboardCards,
  greeting,
  today,
  type ChatSummary,
} from "./dashboard.format";

const NOW = new Date(2026, 10, 6, 9, 30);
const ALL_AREAS = { leads: true, enquiries: true, finance: true, hotels: true };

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
/** A role without the chat console, for whom no family's request waits. */
const NOBODY = { chats: null, requests: 0 };

describe("dashboard.format (TW-01, D-233)", () => {
  it("dates the day and greets the person", () => {
    expect(today(NOW)).toBe("Friday 6 November");
    expect(greeting(NOW, "Eva Mehta")).toBe("Good morning, Eva");
    expect(greeting(new Date(2026, 10, 6, 14), "Eva")).toBe("Good afternoon, Eva");
    expect(greeting(new Date(2026, 10, 6, 19), " ")).toBe("Good evening");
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
    const cards = dashboardCards(DATA, { chats: NO_CHATS, requests: 0 }, ALL_AREAS);
    expect(cards.map((card) => [card.key, card.title, card.detail, card.href])).toEqual([
      ["chat", "No chat is late", "Nobody has taken them yet", "/chat"],
      [
        "enquiries",
        "Five enquiries are waiting on us",
        "One hotel has replied",
        "/enquiries?stage=waiting",
      ],
      [
        "hotels",
        "Three hotels have old rates",
        "Last checked more than 90 days ago",
        "/hotels-admin?freshness=stale",
      ],
      ["leads", "Six new leads", "Two came in this week", "/leads?status=new"],
      [
        "subscriptions",
        "Four subscriptions end soon",
        "Within seven days",
        "/finance?tab=expiring",
      ],
    ]);
  });

  it("says plainly when a list has nothing in it", () => {
    const quiet: StaffDashboard = {
      leads: { new: 0, newThisWeek: 0 },
      enquiries: { waiting: 0, hotelReplied: 0 },
      hotels: { staleRates: 0, maxAgeDays: 90 },
      subscriptions: { expiring: 0, noticeDays: 1 },
    };
    expect(
      dashboardCards(quiet, NOBODY, ALL_AREAS).map((card) => [card.title, card.detail]),
    ).toEqual([
      ["No enquiry is waiting on us", "No hotel’s reply to read"],
      ["Every hotel’s rates are fresh", "All checked in the last 90 days"],
      ["No new leads", "None came in this week"],
      ["No subscription ends soon", "Within one day"],
    ]);
  });

  it("speaks of one as one", () => {
    const one = { ...NO_CHATS, overdue: 1 };
    const [chat, enquiry] = dashboardCards(
      { ...DATA, enquiries: { waiting: 1, hotelReplied: 0 } },
      { chats: one, requests: 0 },
      ALL_AREAS,
    );
    expect([chat?.title, chat?.detail, chat?.action]).toEqual([
      "One chat has waited over 15 minutes",
      "Nobody has taken it yet",
      "Answer it",
    ]);
    expect([enquiry?.title, enquiry?.action]).toEqual([
      "One enquiry is waiting on us",
      "Answer it",
    ]);
  });

  it("leaves out what the server withheld, what the areas hide, and chat without the console", () => {
    const pm: StaffDashboard = { ...DATA, enquiries: null, subscriptions: null };
    const areas = { ...ALL_AREAS, finance: false, hotels: false };
    expect(dashboardCards(pm, NOBODY, areas).map((card) => card.key)).toEqual(["leads"]);
    const only = { leads: false, enquiries: true, finance: false, hotels: false };
    expect(dashboardCards(DATA, NOBODY, only)).toHaveLength(1);
  });

  it("has a card for what families asked, only while something waits (D-344)", () => {
    const waitingFor = (requests: number) =>
      dashboardCards({ ...DATA, enquiries: null }, { chats: null, requests }, ALL_AREAS)[0];
    expect(waitingFor(2)).toMatchObject({
      key: "requests",
      title: "Two requests wait for you",
      detail: "Families asked these about their weddings",
      action: "Read them",
      href: "/weddings/requests",
    });
    expect(waitingFor(1)).toMatchObject({
      title: "One request waits for you",
      detail: "A family asked this about their wedding",
      action: "Read it",
    });
    expect(waitingFor(0)?.key).toBe("hotels");
  });

  it("golds one card: overdue chats, else enquiries waiting, else families' requests, else none", () => {
    const quiet = { ...DATA, enquiries: { waiting: 0, hotelReplied: 0 } };
    expect(attentionCard(DATA, { chats: { ...NO_CHATS, overdue: 2 }, requests: 1 })).toBe("chat");
    expect(attentionCard(DATA, { chats: NO_CHATS, requests: 1 })).toBe("enquiries");
    expect(attentionCard(quiet, { chats: NO_CHATS, requests: 1 })).toBe("requests");
    expect(attentionCard(quiet, { chats: NO_CHATS, requests: 0 })).toBeNull();
  });
});
