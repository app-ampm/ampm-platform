import type { Href } from "expo-router";

import { STAFF_NOTICES, type StaffNoticeSubject } from "@ampm/core";

/** The screen each subject opens, or null when it has none. Finance has no client pages (D-127). */
const HREFS: Readonly<Record<StaffNoticeSubject, (id: string | null) => Href | null>> = {
  enquiry: (id) => (id ? `/enquiries/${id}` : "/enquiries"),
  enquiries: () => "/enquiries",
  wedding: (id) => (id ? `/weddings/${id}` : "/weddings"),
  budget: (id) => (id ? `/weddings/${id}/budget` : "/weddings"),
  payments: (id) => (id ? `/weddings/${id}/payments` : "/weddings"),
  designs: (id) => (id ? `/weddings/${id}/designs` : "/weddings"),
  invitations: (id) => (id ? `/weddings/${id}/invitations` : "/weddings"),
  menus: (id) => (id ? `/weddings/${id}/menus` : "/weddings"),
  rooms: (id) => (id ? `/weddings/${id}/rooms` : "/weddings"),
  rooming: (id) => (id ? `/guests/rooms?wedding=${id}` : "/guests/rooms"),
  roster: (id) => (id ? `/weddings/${id}/roster` : "/weddings"),
  incidents: (id) => (id ? `/weddings/${id}/incidents` : "/weddings"),
  runOfShow: (id) => (id ? `/weddings/${id}/run-of-show` : "/weddings"),
  readiness: (id) => (id ? `/weddings/${id}/readiness` : "/weddings"),
  closing: (id) => (id ? `/weddings/${id}/closing` : "/weddings"),
  travel: (id) => (id ? `/guests/travel?wedding=${id}` : "/guests/travel"),
  files: (id) => (id ? `/weddings/${id}/files` : "/weddings"),
  guests: (id) => (id ? `/guests?wedding=${id}` : "/guests"),
  guest_help: (id) => (id ? `/guests/help?wedding=${id}` : "/guests/help"),
  history: () => "/admin/audit",
  clean_ups: () => "/admin/hotel-retention",
  vendors: (id) => (id ? `/weddings/${id}/vendors` : "/weddings"),
  request: (id) => (id ? `/weddings/requests/${id}` : "/weddings/requests"),
  task: (id) => (id ? `/tasks/${id}` : "/tasks"),
  lead: (id) => (id ? `/leads/${id}` : "/leads"),
  account: (id) => (id ? `/leads/accounts/${id}` : "/leads/accounts"),
  finance: () => "/finance",
  rates: () => "/hotels-admin/verifications",
  forms: (id) => (id ? `/hotels-admin/requests/${id}` : "/hotels-admin/requests"),
  nothing: () => null,
};

/**
 * A staff notice as the inbox shows it, in core's words (D-250), or undefined when it is not one.
 *
 * @example
 * staffNoticeCopy("enquiry.submitted", id)?.href; // "/enquiries/<id>"
 */
export function staffNoticeCopy(templateKey: string, entityId: string | null) {
  const notice = STAFF_NOTICES[templateKey];
  if (!notice) return undefined;
  return { title: notice.title, body: notice.body, href: HREFS[notice.subject](entityId) };
}
