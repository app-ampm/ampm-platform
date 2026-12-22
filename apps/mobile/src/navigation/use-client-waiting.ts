import { useHotelEnquiries, useMe } from "@ampm/api-client";

import { isAnswerDue } from "@/features/portal/next-step";
import { useIsSignedIn } from "@/lib/session";

import type { ClientAreaKey } from "./client-areas";
import { useUnreadNoticeCount } from "./use-unread-notices";

/** How many of the client's enquiries need their answer, the ones the list shows in gold; none where they may not ask. */
export function useEnquiriesToAnswer(): number {
  const me = useMe({ enabled: useIsSignedIn() });
  const canAsk =
    me.data?.principal.type === "client" &&
    me.data.entitlements.modules.includes("hotel_assistance") &&
    // To read, not to answer: their plan has ended.
    !me.data.entitlements.readOnlyModules.includes("hotel_assistance");
  const enquiries = useHotelEnquiries({}, { enabled: canAsk });
  const now = new Date();
  return canAsk ? enquiries.items.filter((enquiry) => isAnswerDue(enquiry, now)).length : 0;
}

/**
 * The gold counts of the client's areas, on a phone's tabs and in the portal's top navigation: the
 * proposals waiting for their answer, and the notices they have not seen, whose inbox opens from More
 * (CP-39, D-210).
 *
 *   const waiting = useClientWaiting();
 *   waiting.enquiries // 1
 */
export function useClientWaiting(): Readonly<Partial<Record<ClientAreaKey, number>>> {
  return { enquiries: useEnquiriesToAnswer(), more: useUnreadNoticeCount() };
}
