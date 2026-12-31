import { hasOwnWedding, usePortalPlan } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import { hasHotelAssistance } from "@/features/portal/portal.format";
import { untilLabel } from "@/features/portal/plan-status.format";
import { PRIVACY_URL, TERMS_URL } from "@/lib/site-links";
import { useClientChatUnread } from "@/navigation/client-chat";
import { ADMIN_CONSOLE } from "@/navigation/staff-area-list";
import { hasAdminConsole, phoneAreasFor } from "@/navigation/staff-areas";
import { showsTrialScreens } from "@/navigation/trial-screens";
import { useEnquiriesToAnswer, useRequestsToAnswer } from "@/navigation/use-client-waiting";
import { useStaffWaiting } from "@/navigation/use-staff-waiting";
import { useUnreadNoticeCount } from "@/navigation/use-unread-notices";

import type { MoreLink } from "./more-links";

const GALLERY: MoreLink = { title: "Component gallery", href: "/gallery", icon: "grid" };
const PREFERENCES: MoreLink = {
  title: "What we send you",
  href: "/account/notification-preferences",
  icon: "sliders",
};
/** The team's own page of what is where (D-476). */
export const HELP: MoreLink = { title: "Help", href: "/help", icon: "help" };
const SETTINGS: MoreLink = { title: "Settings", href: ADMIN_CONSOLE, icon: "settings" };
const LEGAL: readonly MoreLink[] = [
  { title: "Privacy notice", url: PRIVACY_URL, icon: "shield-check" },
  { title: "Terms", url: TERMS_URL, icon: "file" },
];

/** The person's notices, with how many they have not seen (CP-39, D-210; staff too, D-250). */
function useNoticesLink(): MoreLink {
  const unread = useUnreadNoticeCount();
  return {
    title: "Notifications",
    href: "/account/notifications",
    icon: "bell",
    waiting: unread > 0 ? `${unread} new` : undefined,
  };
}

/** The pages every account has: its settings, the two texts, and the gallery in development (D-247). */
export function accountLinks(): readonly MoreLink[] {
  return [PREFERENCES, ...LEGAL, ...(showsTrialScreens() ? [GALLERY] : [])];
}

/** What a family asked of AMPM for their wedding; nothing before there is one. */
function useRequestsLink(me: MeResponse): readonly MoreLink[] {
  const asked = useRequestsToAnswer();
  if (!hasOwnWedding(me)) return [];
  const waiting = asked > 0 ? `${asked} to answer` : undefined;
  return [{ title: "Your requests", href: "/portal/wedding/requests", icon: "inbox", waiting }];
}

/**
 * What a client keeps coming back for (App-More's first card): what they asked for their wedding, the enquiries,
 * the chat, the notices.
 */
export function useClientLinks(me: MeResponse): readonly MoreLink[] {
  const requests = useRequestsLink(me);
  const isClient = me.principal.type === "client";
  // A demo may ask too, but what it asks goes to Sales, so it never has an enquiry to come back to.
  const hasEnquiries = isClient && hasHotelAssistance(me);
  const toAnswer = useEnquiriesToAnswer();
  const replies = useClientChatUnread();
  const notices = useNoticesLink();
  return [
    ...requests,
    ...(hasEnquiries
      ? [
          {
            title: "My enquiries",
            href: "/portal/requests",
            icon: "clipboard",
            waiting: toAnswer > 0 ? `${toAnswer} to answer` : undefined,
          } as const,
        ]
      : []),
    ...(isClient
      ? [
          {
            title: "Chat with AMPM",
            href: "/portal/chat",
            icon: "messages",
            waiting: replies > 0 ? `${replies} new` : undefined,
          } as const,
        ]
      : []),
    notices,
  ];
}

/** The client's plan, with the day it runs to, for the second card. A demo has none. */
export function usePlanLink(me: MeResponse): readonly MoreLink[] {
  const plan = usePortalPlan({ enabled: me.principal.type === "client" });
  if (me.principal.type !== "client") return [];
  const term = plan.data?.current;
  return [
    {
      title: "Your plan",
      href: "/portal/plan",
      icon: "hotel",
      detail: term ? untilLabel(term, new Date()) || undefined : undefined,
    },
  ];
}

/** The team's areas a phone's tabs have no room for, the admin pages, and the notices (Team-More). */
export function useStaffLinks(me: MeResponse): readonly MoreLink[] {
  const notices = useNoticesLink();
  const { tasks: due = 0 } = useStaffWaiting(me);
  const areas = phoneAreasFor(me).inMore.map(({ key, label, href, icon }) => ({
    title: label,
    href,
    icon,
    waiting: key === "tasks" && due > 0 ? `${due} due` : undefined,
  }));
  return [...areas, ...(hasAdminConsole(me) ? [SETTINGS] : []), notices];
}

/** The notices alone, under the tiles of the team's new Menu. */
export function useNoticesLinks(): readonly MoreLink[] {
  return [useNoticesLink()];
}
