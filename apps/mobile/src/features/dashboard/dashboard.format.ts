import type { Href } from "expo-router";

import { capitalised, countWord, type ConversationView, type StaffDashboard } from "@ampm/core";
import type { SceneName } from "@ampm/ui";

import { isOverdue, waitingMinutes } from "../chat-console/console.format";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** The dashboard's greeting: "Good morning, Eva", by the hour, to the first name. */
export function greeting(now: Date, name: string): string {
  const hour = now.getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const first = name.trim().split(/\s+/)[0];
  return first ? `Good ${part}, ${first}` : `Good ${part}`;
}

/** The open conversations waiting on a reply from AMPM, from the console's first page. */
export interface ChatSummary {
  /** Oldest wait first. */
  readonly waiting: readonly ConversationView[];
  /** Waiting with nobody on it past the console's alert time. */
  readonly overdue: number;
  readonly alertMinutes: number;
  /** More conversations wait beyond the page read: the count is a floor. */
  readonly isFloor: boolean;
}

/** What the console's open conversations say about who is waiting on AMPM. */
export function chatSummary(
  conversations: readonly ConversationView[],
  hasMore: boolean,
  alertMinutes: number,
  now: Date,
): ChatSummary {
  const waiting = conversations
    .filter((conversation) => waitingMinutes(conversation, now) !== null)
    .sort((a, b) => Date.parse(a.lastMessageAt) - Date.parse(b.lastMessageAt));
  const overdue = waiting.filter((conversation) =>
    isOverdue(conversation, now, alertMinutes),
  ).length;
  return { waiting, overdue, alertMinutes, isFloor: hasMore };
}

export type DashboardCardKey = "leads" | "enquiries" | "chat" | "subscriptions" | "hotels";

/** One list the person looks after: what it holds now, and the filtered list it opens. */
export interface DashboardCard {
  readonly key: DashboardCardKey;
  readonly title: string;
  readonly detail: string;
  /** The button's words when this is the card that needs someone now. */
  readonly action: string;
  readonly href: Href;
  readonly scene: SceneName;
}

/** "Four enquiries", "One enquiry", "No enquiries". */
function counted(count: number, one: string, many: string): string {
  if (count === 0) return `No ${many}`;
  return `${capitalised(countWord(count))} ${count === 1 ? one : many}`;
}

function leadsCard(leads: NonNullable<StaffDashboard["leads"]>): DashboardCard {
  return {
    key: "leads",
    title: counted(leads.new, "new lead", "new leads"),
    detail:
      leads.newThisWeek === 0
        ? "None came in this week"
        : `${capitalised(countWord(leads.newThisWeek))} came in this week`,
    action: "Read them",
    href: "/leads?status=new",
    scene: "haveli",
  };
}

function enquiriesCard(enquiries: NonNullable<StaffDashboard["enquiries"]>): DashboardCard {
  const { waiting, hotelReplied } = enquiries;
  return {
    key: "enquiries",
    title:
      waiting === 0
        ? "No enquiry is waiting on us"
        : `${counted(waiting, "enquiry is", "enquiries are")} waiting on us`,
    detail:
      hotelReplied > 0
        ? `${counted(hotelReplied, "hotel has", "hotels have")} replied`
        : "No hotel’s reply to read",
    action: waiting === 1 ? "Answer it" : "Answer them",
    href: "/enquiries?stage=waiting",
    scene: "garden",
  };
}

function chatCard(chats: ChatSummary): DashboardCard {
  const late = chats.overdue;
  return {
    key: "chat",
    title:
      late === 0
        ? "No chat is late"
        : `${counted(late, "chat has", "chats have")} waited over ${chats.alertMinutes} minutes`,
    detail: late === 1 ? "Nobody has taken it yet" : "Nobody has taken them yet",
    action: late === 1 ? "Answer it" : "Answer them",
    href: "/chat",
    scene: "garden",
  };
}

function subscriptionsCard(
  subscriptions: NonNullable<StaffDashboard["subscriptions"]>,
): DashboardCard {
  const { expiring, noticeDays } = subscriptions;
  return {
    key: "subscriptions",
    title:
      expiring === 0
        ? "No subscription ends soon"
        : `${counted(expiring, "subscription ends", "subscriptions end")} soon`,
    detail: `Within ${countWord(noticeDays)} ${noticeDays === 1 ? "day" : "days"}`,
    action: "See them",
    href: "/finance?tab=expiring",
    scene: "wedding",
  };
}

function hotelsCard(hotels: NonNullable<StaffDashboard["hotels"]>): DashboardCard {
  const { staleRates, maxAgeDays } = hotels;
  if (staleRates === 0) {
    return {
      key: "hotels",
      title: "Every hotel’s rates are fresh",
      detail: `All checked in the last ${maxAgeDays} days`,
      action: "See the hotels",
      href: "/hotels-admin",
      scene: "aravalli",
    };
  }
  return {
    key: "hotels",
    title: `${counted(staleRates, "hotel has", "hotels have")} old rates`,
    detail: `Last checked more than ${maxAgeDays} days ago`,
    action: "Check them",
    href: "/hotels-admin?freshness=stale",
    scene: "aravalli",
  };
}

/** Which of the dashboard's lists the person's areas show (a card opens its area's list). */
export interface CardAreas {
  readonly leads: boolean;
  readonly enquiries: boolean;
  readonly finance: boolean;
  readonly hotels: boolean;
}

/**
 * The cards a person sees (TW-01): a list the server counted (null is not theirs to see) that their
 * areas show, and the chats when their console is there.
 */
export function dashboardCards(
  data: StaffDashboard,
  chats: ChatSummary | null,
  areas: CardAreas,
): DashboardCard[] {
  return [
    chats ? chatCard(chats) : null,
    data.enquiries && areas.enquiries ? enquiriesCard(data.enquiries) : null,
    data.hotels && areas.hotels ? hotelsCard(data.hotels) : null,
    data.leads && areas.leads ? leadsCard(data.leads) : null,
    data.subscriptions && areas.finance ? subscriptionsCard(data.subscriptions) : null,
  ].filter((card): card is DashboardCard => card !== null);
}

/**
 * The one card in gold (gold is action, one per screen): chats nobody has taken in time first, then the
 * enquiries waiting on AMPM; none when nothing is waiting.
 */
export function attentionCard(
  data: StaffDashboard,
  chats: ChatSummary | null,
): DashboardCardKey | null {
  if (chats && chats.overdue > 0) return "chat";
  if (data.enquiries && data.enquiries.waiting > 0) return "enquiries";
  return null;
}

/** The line under the greeting: "Friday 6 November", on the device's own clock. */
export function today(now: Date): string {
  return `${WEEKDAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
}
