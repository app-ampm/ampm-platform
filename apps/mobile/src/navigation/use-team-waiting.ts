import type { MeResponse } from "@ampm/core";
import type { NavRailItem, PageMenuItem } from "@ampm/ui";

import { INBOX } from "./staff-area-list";
import type { PlacePage, StaffPlace } from "./staff-place-list";
import { useStaffWaiting } from "./use-staff-waiting";
import { useUnreadNoticeCount } from "./use-unread-notices";

type Counts = Pick<PageMenuItem, "badge" | "count">;

/** What waits, for the places and the pages of the team's menu. */
export interface TeamWaiting {
  /** On gold, what waits for the person on a page; quietly, the notices they have not seen. */
  readonly on: (page: PlacePage) => Counts;
  /** All that waits in a place. */
  readonly in: (place: Pick<StaffPlace, "pages">) => Pick<NavRailItem, "badge" | "count">;
}

const sum = (numbers: readonly (number | undefined)[]) =>
  numbers.reduce<number>((total, each = 0) => total + each, 0);

/**
 * The counts of the team's new menu: the same as the old menu's (`useStaffWaiting`), each on the page it is about
 * and added up on its place.
 *
 *   const waiting = useTeamWaiting(me);
 *   waiting.on({ label: "Chats", href: "/chat" }); // { badge: 5 }
 */
export function useTeamWaiting(me: MeResponse): TeamWaiting {
  const { chat, enquiries, weddings: requests, tasks } = useStaffWaiting(me);
  const unread = useUnreadNoticeCount();
  const badges: Readonly<Partial<Record<string, number>>> = {
    [INBOX]: sum([chat, enquiries, requests]),
    "/chat": chat,
    "/enquiries": enquiries,
    "/weddings/requests": requests,
    "/tasks": tasks,
  };
  const on = ({ href }: PlacePage): Counts =>
    href === "/account/notifications" && unread > 0 ? { count: unread } : { badge: badges[href] };
  return {
    on,
    in: ({ pages }) => {
      // The page that gathers the others counts what they do.
      const counts = pages.filter(({ gathersOthers }) => gathersOthers !== true).map(on);
      const quiet = sum(counts.map(({ count }) => count));
      const badge = sum(counts.map((each) => each.badge));
      return quiet > 0 ? { badge, count: quiet } : { badge };
    },
  };
}
