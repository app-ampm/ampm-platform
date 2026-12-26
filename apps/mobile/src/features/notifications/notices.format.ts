import type { Href } from "expo-router";

import {
  capitalised,
  clockTime,
  countWord,
  formatShortDay,
  relativeDay,
  type NotificationView,
} from "@ampm/core";
import type { IconName } from "@ampm/ui";

import { DESIGN_NOTICES } from "./design-notices.format";
import { FILE_NOTICES } from "./file-notices.format";
import { PAYMENT_NOTICES } from "./payment-notices.format";
import { VENDOR_NOTICES } from "./vendor-notices.format";
import { staffNoticeCopy } from "./staff-notices.format";

/** What a notice says and where it leads, as the inbox shows it (CP-39, D-210). */
export interface NoticeCopy {
  readonly title: string;
  readonly body: string | null;
  /** The notice's subject, or null when it has no screen of its own. */
  readonly href: Href | null;
}

export type NoticeTemplate = (entityId: string | null, entityType: string | null) => NoticeCopy;

/** What a family was asked about: a hotel's proposal has a page of its own, anything else is in their approvals. */
const askedHref = (id: string | null, entityType: string | null): Href =>
  id && entityType === "hotel_proposal" ? `/portal/proposals/${id}` : "/portal/approvals";

/** Something a family asked AMPM for (CP-37). */
const requestHref = (id: string | null): Href =>
  id ? `/portal/wedding/requests/${id}` : "/portal/wedding/requests";

/** The family's home, on the wedding a notice is about: what it has once that is over (CP-41). */
const homeHref = (id: string | null): Href => (id ? `/portal?wedding=${id}` : "/portal");

/** The family's own page of the wedding a notice is about (CP-21). */
const weddingHref = (id: string | null): Href =>
  id ? `/portal/wedding?wedding=${id}` : "/portal/wedding";

/**
 * The in-app notices a client receives, by template key (the API's senders: the enquiry's status
 * writer, the service agreement send, the subscription's activation and expiry). Each says what
 * happened in plain words and opens its subject: the request, the requests list (an agreement belongs
 * to one), hotel discovery once a plan is active, or the plan page, where it is renewed.
 */
const CLIENT_NOTICES: Readonly<Record<string, NoticeTemplate>> = {
  ...DESIGN_NOTICES,
  ...FILE_NOTICES,
  ...PAYMENT_NOTICES,
  ...VENDOR_NOTICES,
  "enquiry.status_changed": (entityId) => ({
    title: "News about your enquiry",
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
    title: "AMPM asked a hotel for you",
    body: "Open it to see where it stands.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "proposal.comment_from_ampm": (entityId) => ({
    title: "AMPM commented on your proposal",
    body: "Open it to read the reply.",
    href: entityId ? `/portal/proposals/${entityId}` : "/portal/requests",
  }),
  "visit.proposed": (entityId) => ({
    title: "A hotel visit is planned for you",
    body: "Open your enquiry to see the day. AMPM will confirm it with you.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "visit.confirmed": (entityId) => ({
    title: "Your hotel visit is confirmed",
    body: "Open your enquiry to see the day.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "visit.moved": (entityId) => ({
    title: "Your hotel visit has a new day",
    body: "Open your enquiry to see it.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "visit.cancelled": (entityId) => ({
    title: "Your hotel visit was cancelled",
    body: "Open your enquiry to see where it stands.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "visit.reminder": (entityId) => ({
    title: "Your hotel visit is coming up",
    body: "Open your enquiry to see the day.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "booking.step_added": (entityId) => ({
    title: "Your booking has new steps",
    body: "Open your enquiry to see each one and when it is due.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "booking.step_done": (entityId) => ({
    title: "A step of your booking is done",
    body: "Open your enquiry to see what is left.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "booking.step_due_soon": (entityId) => ({
    title: "A step of your booking is due soon",
    body: "Open your enquiry to see which one and when.",
    href: entityId ? `/portal/requests/${entityId}` : "/portal/requests",
  }),
  "agreement.sent": () => ({
    title: "AMPM sent you an agreement",
    body: "It’s on your plan page, waiting for your yes.",
    href: "/portal/plan",
  }),
  "subscription.activated": () => ({
    title: "Your plan is active",
    body: "Hotel discovery is open.",
    href: "/hotels",
  }),
  "subscription.expiring": () => ({
    title: "Your plan ends soon",
    body: "Renew it to keep hotel discovery open.",
    href: "/portal/plan",
  }),
  "subscription.expired": () => ({
    title: "Your plan has ended",
    body: "Renew it to open hotel discovery again.",
    href: "/portal/plan",
  }),
  "subscription.suspended": () => ({
    title: "Your plan is paused",
    body: "Hotel discovery is closed for now. AMPM will be in touch about your payment.",
    href: "/portal/plan",
  }),
  "wedding.family_joined": (entityId) => ({
    title: "Your wedding is open in the app",
    body: "AMPM added you to it.",
    href: weddingHref(entityId),
  }),
  "wedding.planning_started": (entityId) => ({
    title: "AMPM has started planning your wedding",
    body: "Open it to see who is working on it.",
    href: weddingHref(entityId),
  }),
  "wedding.on_hold": (entityId) => ({
    title: "Your wedding planning is on hold",
    body: "You can still read everything until we start again.",
    href: weddingHref(entityId),
  }),
  "wedding.resumed": (entityId) => ({
    title: "Your wedding planning has started again",
    body: "Everything is where you left it.",
    href: weddingHref(entityId),
  }),
  "wedding.photos_shared": (entityId) => ({
    title: "Your wedding photos are ready",
    body: "The link to them is on your home.",
    href: homeHref(entityId),
  }),
  "wedding.closed": (entityId) => ({
    title: "Your wedding is closed",
    body: "Everything of it is still there to read and download. Tell us how it was.",
    href: homeHref(entityId),
  }),
  "wedding.reading_ends": (entityId) => ({
    title: "Your wedding is here a little longer",
    body: "Soon you can’t open it any more. Download what you want to keep.",
    href: homeHref(entityId),
  }),
  "wedding.reading_again": (entityId) => ({
    title: "You can read your wedding again",
    body: "AMPM opened it to you. Your home says until when.",
    href: homeHref(entityId),
  }),
  "approval.requested": (entityId, entityType) => ({
    title: "AMPM needs your answer",
    body: "Open it to read it and decide.",
    href: askedHref(entityId, entityType),
  }),
  "approval.reminder": (entityId, entityType) => ({
    title: "AMPM is waiting for your answer",
    body: "The day they asked for it by is near.",
    href: askedHref(entityId, entityType),
  }),
  "approval.asked_again": () => ({
    title: "AMPM is waiting for your family’s answer",
    body: "Open it to see everything that’s waiting.",
    href: "/portal/approvals",
  }),
  "approval.recorded": (entityId, entityType) => ({
    title: "AMPM wrote down your answer",
    body: "Open it to check it is what you said.",
    href: askedHref(entityId, entityType),
  }),
  "approval.settled": (entityId, entityType) => ({
    title: "Your family has answered",
    body: "Open it to see what was decided.",
    href: askedHref(entityId, entityType),
  }),
  "request.question": (entityId) => ({
    title: "AMPM has a question for you",
    body: "It’s about something you asked for. Open it to write back.",
    href: requestHref(entityId),
  }),
  "request.answered": (entityId) => ({
    title: "AMPM has answered you",
    body: "Open what you asked for to read the answer.",
    href: requestHref(entityId),
  }),
  "request.done": (entityId) => ({
    title: "Something you asked for is done",
    body: "Open it to see what AMPM wrote.",
    href: requestHref(entityId),
  }),
  "request.message": (entityId) => ({
    title: "AMPM wrote to you",
    body: "It’s about something you asked for. Open it to read it.",
    href: requestHref(entityId),
  }),
  "request.written_down": (entityId) => ({
    title: "AMPM wrote down what you asked for",
    body: "Open it to check it is right, and to follow it.",
    href: requestHref(entityId),
  }),
  "subscription.resumed": () => ({
    title: "Your plan is active again",
    body: "Hotel discovery is open.",
    href: "/hotels",
  }),
  "subscription.cancelled": () => ({
    title: "Your plan was cancelled",
    body: "Your saved hotels and enquiries are kept. Talk to AMPM to start a new plan.",
    href: "/portal/plan",
  }),
  "subscription.extended": () => ({
    title: "Your plan was extended",
    body: "AMPM moved its end date later. This opens the new date.",
    href: "/portal/plan",
  }),
};

/** A notice the app has no words for yet still shows, plainly, with nothing to open. */
const UNKNOWN_NOTICE: NoticeCopy = { title: "A notice from AMPM", body: null, href: null };

/**
 * The words and the link of one notice, a client's or the team's (their keys never overlap).
 *
 * @example
 * noticeCopy(notice).title; // "News about your enquiry"
 */
export function noticeCopy({
  templateKey,
  entityType,
  entityId,
}: Pick<NotificationView, "templateKey" | "entityType" | "entityId">): NoticeCopy {
  const template = CLIENT_NOTICES[templateKey];
  if (template) return template(entityId, entityType);
  return staffNoticeCopy(templateKey, entityId) ?? UNKNOWN_NOTICE;
}

/** Unread until its reader opens it or marks every notice read. */
export function isUnread(notice: NotificationView): boolean {
  return notice.status !== "read";
}

/** When it came: the time today, the day before that ("4 Nov"). */
export function noticeTime(createdAt: string, now: Date): string {
  return relativeDay(createdAt, now) === "Today"
    ? clockTime(createdAt)
    : formatShortDay(createdAt, now);
}

/** What a notice is about, from the first word of its key: "proposal.shared" is about a proposal. */
const ICONS: Readonly<Record<string, IconName>> = {
  enquiry: "hotel",
  proposal: "file",
  agreement: "handshake",
  visit: "calendar-check",
  booking: "list-checks",
  subscription: "wallet",
  crm: "users",
  lead: "user-plus",
  hotel: "hotel",
  payment: "rupee",
  wedding: "heart",
  approval: "check-circle",
  request: "inbox",
  budget: "wallet",
  vendor: "truck",
  design: "image",
  invitation: "mail",
  menu: "utensils",
  file: "file",
  task: "list-checks",
};

/** The icon on a notice's tile; a bell for one the app has no picture for. */
export function noticeIcon(templateKey: string): IconName {
  return ICONS[templateKey.split(".")[0] ?? ""] ?? "bell";
}

/** The notices still to see, and the ones already seen. */
export interface NoticeGroups {
  readonly unseen: readonly NotificationView[];
  readonly earlier: readonly NotificationView[];
}

/**
 * The inbox as App-Notifications reads it: what the person has not seen first, then the rest, each in the
 * API's newest-first order.
 *
 * @example
 * groupNotices(items).unseen.length; // 3
 */
export function groupNotices(notices: readonly NotificationView[]): NoticeGroups {
  return {
    unseen: notices.filter(isUnread),
    earlier: notices.filter((notice) => !isUnread(notice)),
  };
}

/** "Three you haven’t seen", "One you haven’t seen". */
export function unseenTitle(count: number): string {
  return `${capitalised(countWord(count))} you haven’t seen`;
}
