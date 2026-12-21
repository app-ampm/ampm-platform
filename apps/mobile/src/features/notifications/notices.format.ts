import type { Href } from "expo-router";

import { clockTime, relativeDay, type NotificationView } from "@ampm/core";

import { staffNoticeCopy } from "./staff-notices.format";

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
  "enquiry.confirmed": (entityId) => ({
    title: "Your hotel booking is confirmed",
    body: "Open it to see its milestones.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "proposal.shared": (entityId) => ({
    title: "Your hotel proposal is ready",
    body: "Open it to read it and decide.",
    href: entityId ? `/portal/proposals/${entityId}` : "/portal/requests",
  }),
  "enquiry.opened_for_you": (entityId) => ({
    title: "AMPM opened a hotel request for you",
    body: "Open it to see the details and follow it.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "proposal.comment_from_ampm": (entityId) => ({
    title: "AMPM commented on your proposal",
    body: "Open it to read the reply.",
    href: entityId ? `/portal/proposals/${entityId}` : "/portal/requests",
  }),
  "visit.proposed": (entityId) => ({
    title: "A hotel visit is planned for you",
    body: "Open your request to see the day. AMPM will confirm it with you.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "visit.confirmed": (entityId) => ({
    title: "Your hotel visit is confirmed",
    body: "Open your request to see the day.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "visit.moved": (entityId) => ({
    title: "Your hotel visit has a new day",
    body: "Open your request to see it.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "visit.cancelled": (entityId) => ({
    title: "Your hotel visit was cancelled",
    body: "Open your request to see where it stands.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "visit.reminder": (entityId) => ({
    title: "Your hotel visit is coming up",
    body: "Open your request to see the day.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "booking.step_added": (entityId) => ({
    title: "Your booking has new steps",
    body: "Open your request to see each one and when it is due.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "booking.step_done": (entityId) => ({
    title: "A step of your booking is done",
    body: "Open your request to see what is left.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "booking.step_due_soon": (entityId) => ({
    title: "A step of your booking is due soon",
    body: "Open your request to see which one and when.",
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
 * The words and the link of one notice, a client's or the team's (their keys never overlap).
 *
 * @example
 * noticeCopy(notice).title; // "Your hotel request has an update"
 */
export function noticeCopy(notice: Pick<NotificationView, "templateKey" | "entityId">): NoticeCopy {
  const { templateKey, entityId } = notice;
  const template = CLIENT_NOTICES[templateKey];
  if (template) return template(entityId);
  return staffNoticeCopy(templateKey, entityId) ?? UNKNOWN_NOTICE;
}

/** Unread until its reader opens it or marks every notice read. */
export function isUnread(notice: NotificationView): boolean {
  return notice.status !== "read";
}

/** The time of day a notice arrived, on the 24-hour clock of the device: "18:02". */
export function noticeTime(createdAt: string): string {
  return clockTime(createdAt);
}

/** One day's notices, newest first, under the day's name. */
export interface NoticeDay {
  readonly label: string;
  readonly notices: readonly NotificationView[];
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
    const label = relativeDay(notice.createdAt, now);
    const last = days[days.length - 1];
    if (last && last.label === label) last.notices.push(notice);
    else days.push({ label, notices: [notice] });
  }
  return days;
}
