import { splitArea } from "./split-area";

const clients = splitArea(() => import("./client/base"));
const teams = splitArea(() => import("./team/base"));
/** Apart from the menus: the line a chat is on is a good part of their size, and no page waits for it. */
const presence = splitArea(() => import("@/navigation/client-chat-presence"));

export const preloadClientMenus = clients.preload;
export const preloadTeamMenus = teams.preload;

export const ClientChatPresence = presence.piece("ClientChatPresence");
export const ClientTabBar = clients.piece("ClientTabBar");
export const ClientTopNav = clients.piece("ClientTopNav");
export const StaffRail = teams.piece("StaffRail");
export const StaffTabBar = teams.piece("StaffTabBar");
