import type { Href } from "expo-router";

import type { ConversationView, StaffDashboard } from "@ampm/core";

import { isOverdue, waitingMinutes } from "../chat-console/console.format";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The dashboard's eyebrow (T1): "Friday · 6 Nov 2026", on the device's own clock. */
export function dayEyebrow(now: Date): string {
  const day = `${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  return `${WEEKDAYS[now.getDay()]} · ${day}`;
}

/** The dashboard's greeting (T1): "Good morning, Eva.", by the hour, to the first name. */
export function greeting(now: Date, name: string): string {
  const hour = now.getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const first = name.trim().split(/\s+/)[0];
  return first ? `Good ${part}, ${first}.` : `Good ${part}.`;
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

export type DashboardCardKey = "leads" | "enquiries" | "chat" | "subscriptions";

/** One stat card: what it counts, what that means, and the filtered list it opens. */
export interface DashboardCard {
  readonly key: DashboardCardKey;
  readonly label: string;
  readonly value: string;
  readonly caption: string;
  readonly href: Href;
}

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

function leadsCard(leads: NonNullable<StaffDashboard["leads"]>): DashboardCard {
  return {
    key: "leads",
    label: "New leads",
    value: String(leads.new),
    caption: `${leads.newThisWeek} this week`,
    href: "/leads?status=new",
  };
}

function enquiriesCard(enquiries: NonNullable<StaffDashboard["enquiries"]>): DashboardCard {
  const replies = enquiries.hotelReplied;
  return {
    key: "enquiries",
    label: "Waiting on AMPM",
    value: String(enquiries.waiting),
    caption:
      replies > 0
        ? `${plural(replies, "hotel reply", "hotel replies")} to read`
        : "No hotel replies",
    href: "/enquiries?stage=waiting",
  };
}

function chatCard(chats: ChatSummary): DashboardCard {
  const late = chats.overdue;
  return {
    key: "chat",
    label: "Unanswered chats",
    value: `${chats.waiting.length}${chats.isFloor ? "+" : ""}`,
    caption: late > 0 ? `${late} past ${chats.alertMinutes} min` : "None past reply time",
    href: "/chat",
  };
}

function subscriptionsCard(
  subscriptions: NonNullable<StaffDashboard["subscriptions"]>,
): DashboardCard {
  return {
    key: "subscriptions",
    label: "Expiring subscriptions",
    value: String(subscriptions.expiring),
    caption: `Within ${plural(subscriptions.noticeDays, "day", "days")}`,
    href: "/finance?tab=expiring",
  };
}

/** Which of the dashboard's lists the person's areas show (a card opens its area's list). */
export interface CardAreas {
  readonly leads: boolean;
  readonly enquiries: boolean;
  readonly finance: boolean;
}

/**
 * The stat cards a person sees (TW-01): a count the server sent (null is not theirs to see) whose list
 * their areas show, and the chat card when their console is there. Hotels are a panel, not a card.
 */
export function dashboardCards(
  data: StaffDashboard,
  chats: ChatSummary | null,
  areas: CardAreas,
): DashboardCard[] {
  return [
    data.leads && areas.leads ? leadsCard(data.leads) : null,
    data.enquiries && areas.enquiries ? enquiriesCard(data.enquiries) : null,
    chats ? chatCard(chats) : null,
    data.subscriptions && areas.finance ? subscriptionsCard(data.subscriptions) : null,
  ].filter((card): card is DashboardCard => card !== null);
}

/**
 * The one card in gold (gold is action, one per screen): overdue chats first, then enquiries waiting on
 * AMPM; none when nothing is waiting.
 */
export function attentionCard(
  data: StaffDashboard,
  chats: ChatSummary | null,
): DashboardCardKey | null {
  if (chats && chats.overdue > 0) return "chat";
  if (data.enquiries && data.enquiries.waiting > 0) return "enquiries";
  return null;
}
