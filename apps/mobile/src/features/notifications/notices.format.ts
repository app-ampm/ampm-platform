import type { Href } from "expo-router";

import { formatDay, type NotificationView } from "@ampm/core";

/** What a notice says and where it leads, as the inbox shows it (CP-39, D-210). */
export interface NoticeCopy {
  readonly title: string;
  readonly body: string | null;
  /** The notice's subject, or null when it has no screen of its own. */
  readonly href: Href | null;
}

type NoticeTemplate = (entityId: string | null) => NoticeCopy;

/**
 * The in-app notices a client receives, by template key (the API's senders: the enquiry's status
 * writer, the service agreement send, the subscription's activation and expiry). Each says what
 * happened in plain words and opens its subject: the request, the requests list (an agreement belongs
 * to one), hotel discovery once a plan is active, or the portal home where the plan is renewed.
 */
const CLIENT_NOTICES: Readonly<Record<string, NoticeTemplate>> = {
  "enquiry.status_changed": (entityId) => ({
    title: "Your hotel request has an update",
    body: "Open it to see where it stands.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "agreement.sent": () => ({
    title: "AMPM sent you an agreement",
    body: "It is with your hotel requests, waiting for your acceptance.",
    href: "/portal/requests",
  }),
  "subscription.activated": () => ({
    title: "Your plan is active",
    body: "Hotel discovery is open.",
    href: "/hotels",
  }),
  "subscription.expiring": () => ({
    title: "Your plan ends soon",
    body: "Renew it to keep hotel discovery open.",
    href: "/portal",
  }),
  "subscription.expired": () => ({
    title: "Your plan has ended",
    body: "Renew it to open hotel discovery again.",
    href: "/portal",
  }),
  "subscription.suspended": () => ({
    title: "Your plan is paused",
    body: "Hotel discovery is closed for now. AMPM will be in touch about your payment.",
    href: "/portal",
  }),
  "subscription.resumed": () => ({
    title: "Your plan is active again",
    body: "Hotel discovery is open.",
    href: "/hotels",
  }),
  "subscription.cancelled": () => ({
    title: "Your plan was cancelled",
    body: "Your saved hotels and requests are kept. Talk to AMPM to start a new plan.",
    href: "/portal",
  }),
  "subscription.extended": () => ({
    title: "Your plan was extended",
    body: "AMPM moved its end date later. Your home shows the new date.",
    href: "/portal",
  }),
};

/** A notice the app has no words for yet still shows, plainly, with nothing to open. */
const UNKNOWN_NOTICE: NoticeCopy = { title: "A notice from AMPM", body: null, href: null };

/**
 * The words and the link of one notice.
 *
 * @example
 * noticeCopy(notice).title; // "Your hotel request has an update"
 */
export function noticeCopy(notice: NotificationView): NoticeCopy {
  const template = CLIENT_NOTICES[notice.templateKey];
  return template ? template(notice.entityId) : UNKNOWN_NOTICE;
}

/** Unread until its reader opens it or marks every notice read. */
export function isUnread(notice: NotificationView): boolean {
  return notice.status !== "read";
}

const twoDigits = (value: number): string => String(value).padStart(2, "0");

/** The time of day a notice arrived, on the 24-hour clock of the device: "18:02". */
export function noticeTime(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

/** One day's notices, newest first, under the day's name. */
export interface NoticeDay {
  readonly label: string;
  readonly notices: readonly NotificationView[];
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** "Today", "Yesterday", or the day itself ("12 Feb 2027"), on the device's calendar. */
function dayLabel(createdAt: string, now: Date): string {
  const day = dayKey(new Date(createdAt));
  if (day === dayKey(now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  return day === dayKey(yesterday) ? "Yesterday" : formatDay(createdAt);
}

/**
 * The inbox grouped by day (CP-39), keeping the API's newest-first order.
 *
 * @example
 * groupNoticesByDay(items, new Date()); // [{ label: "Today", notices: [...] }, ...]
 */
export function groupNoticesByDay(
  notices: readonly NotificationView[],
  now: Date,
): readonly NoticeDay[] {
  const days: { label: string; notices: NotificationView[] }[] = [];
  for (const notice of notices) {
    const label = dayLabel(notice.createdAt, now);
    const last = days[days.length - 1];
    if (last && last.label === label) last.notices.push(notice);
    else days.push({ label, notices: [notice] });
  }
  return days;
}
