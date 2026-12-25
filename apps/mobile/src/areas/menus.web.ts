import type { teamMenuAt } from "@/navigation/staff-menus";

import { fetchedFile, useFetchedFile } from "./fetched-file";
import { splitArea } from "./split-area";

const clients = splitArea(() => import("./client/base"));
/** The team's file has more in it than what is drawn: see `useTeamMenuAt`. */
const teamsFile = fetchedFile(() => import("./team/base"));
const teams = splitArea(async () => {
  const { PagesRow, StaffRail, StaffTabBar, TeamNav, TeamTabBar } = await import("./team/base");
  return { PagesRow, StaffRail, StaffTabBar, TeamNav, TeamTabBar };
});
/** Apart from the menus: the line a chat is on is a good part of their size, and no page waits for it. */
const presence = splitArea(() => import("@/navigation/client-chat-presence"));

export const preloadClientMenus = clients.preload;
export const preloadTeamMenus = async (): Promise<void> => {
  await Promise.all([teamsFile.preload(), teams.preload()]);
};

export const ClientChatPresence = presence.piece("ClientChatPresence");
export const ClientTabBar = clients.piece("ClientTabBar");
export const ClientTopNav = clients.piece("ClientTopNav");
export const PagesRow = teams.piece("PagesRow");
export const StaffRail = teams.piece("StaffRail");
export const StaffTabBar = teams.piece("StaffTabBar");
export const TeamNav = teams.piece("TeamNav");
export const TeamTabBar = teams.piece("TeamTabBar");

/** What the team's new menu holds on a path, for whoever has it; null until it is fetched. */
export function useTeamMenuAt(isWanted: boolean): typeof teamMenuAt | null {
  return useFetchedFile(teamsFile, isWanted)?.teamMenuAt ?? null;
}
