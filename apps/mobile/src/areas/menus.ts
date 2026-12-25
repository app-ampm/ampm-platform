/*
 * What is round the pages, for each side. A browser fetches a side's menus with its first page (`menus.web.ts`); the
 * phone apps have both on the device.
 */

import { teamMenuAt } from "@/navigation/staff-menus";

export { ClientChatPresence } from "@/navigation/client-chat-presence";
export { ClientTabBar, ClientTopNav } from "@/navigation/client-menus";
export { PagesRow, StaffRail, StaffTabBar, TeamNav, TeamTabBar } from "@/navigation/staff-menus";

/** What the team's new menu holds on a path: here at once on a phone, null in a browser until it is fetched. */
export const useTeamMenuAt = (_isWanted: boolean): typeof teamMenuAt | null => teamMenuAt;
