import type { Href } from "expo-router";

import { pushData, type PrincipalType, type PushData } from "@ampm/core";

import { audienceOf } from "@/navigation/routes";

import { noticeCopy } from "../notices.format";

const CLOSING = [
  "wedding.closing.team",
  "wedding.closed.team",
  "wedding.reopened.team",
  "wedding.feedback_given",
];
/** What a wedding came to, what may stay open as it closes, that it is over, closed or open again, how it was, and archiving it (D-426 to D-429). */
const isAboutClosing = (templateKey: string): boolean =>
  /^(final_account|closing)\./.test(templateKey) || CLOSING.includes(templateKey);

/**
 * The team's pushes are about an enquiry, a lead, a wedding, a request or a task; each opens on its own screen,
 * and what a family says of its budget or a vendor, its payment, a design or an invitation, and a file it sent, on that
 * tab of its wedding; a guest who needs the team opens Guest help, a late reply the guests, and rooms or a pickup that
 * needs a look the rooming board or the travel page. A check before a function opens its wedding's checks. An identity document that was opened opens the history.
 */
function staffHref({ templateKey, entityType, entityId }: PushData): Href | null {
  if (!entityId) return null;
  if (templateKey === "budget.answered") return `/weddings/${entityId}/budget`;
  if (templateKey === "vendor.answered" || templateKey === "vendor.written")
    return `/weddings/${entityId}/vendors`;
  if (templateKey.startsWith("design.")) return `/weddings/${entityId}/designs`;
  if (templateKey === "invitation.answered") return `/weddings/${entityId}/invitations`;
  if (templateKey === "menu.answered") return `/weddings/${entityId}/menus`;
  if (templateKey === "rooms.look_again") return `/guests/rooms?wedding=${entityId}`;
  if (templateKey === "travel.look_again") return `/guests/travel?wedding=${entityId}`;
  if (templateKey.startsWith("roster.")) return `/weddings/${entityId}/roster`;
  if (templateKey.startsWith("incidents.")) return `/weddings/${entityId}/incidents`;
  if (templateKey.startsWith("run_of_show.")) return `/weddings/${entityId}/run-of-show`;
  if (templateKey.startsWith("readiness.")) return `/weddings/${entityId}/readiness`;
  if (isAboutClosing(templateKey)) return `/weddings/${entityId}/closing`;
  if (templateKey === "identity.opened") return "/admin/audit";
  if (templateKey.startsWith("rooms.")) return `/weddings/${entityId}/rooms`;
  if (templateKey === "guest.replied_late") return `/guests?wedding=${entityId}`;
  if (templateKey.startsWith("guest.")) return `/guests/help?wedding=${entityId}`;
  if (templateKey === "file.added") return `/weddings/${entityId}/files`;
  if (templateKey === "payment.milestone_paid" || templateKey === "payment.said_paid") {
    return `/weddings/${entityId}/payments`;
  }
  if (entityType === "hotel_enquiry") return `/enquiries/${entityId}`;
  if (entityType === "lead") return `/leads/${entityId}`;
  if (entityType === "wedding_project") return `/weddings/${entityId}`;
  if (entityType === "client_request") return `/weddings/requests/${entityId}`;
  if (entityType === "task") return `/tasks/${entityId}`;
  return null;
}

/** A client's chat reply opens its conversation; every other push opens what its inbox notice opens. */
function clientHref({ templateKey, entityType, entityId }: PushData): Href | null {
  if (templateKey === "chat.message") return entityId ? `/portal/chat/${entityId}` : "/portal/chat";
  const about = { entityType: entityType ?? null, entityId: entityId ?? null };
  return noticeCopy({ templateKey, ...about }).href;
}

/**
 * Where a tapped push leads for the person signed in, or null when it has no screen. What was tapped
 * comes from the phone's system, so anything that is not one of AMPM's pushes opens nothing.
 *
 * @example
 * pushHref(tapped, "staff"); // "/enquiries/0192…"
 */
export function pushHref(tapped: unknown, principalType: PrincipalType): Href | null {
  const pushed = pushData.safeParse(tapped);
  if (!pushed.success) return null;
  return audienceOf(principalType) === "staff" ? staffHref(pushed.data) : clientHref(pushed.data);
}
