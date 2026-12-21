import type { IconName } from "@ampm/ui";

import { isOnRoute } from "./routes";

export type ClientAreaKey = "home" | "hotels" | "wedding" | "approvals" | "more" | "chat";

/** The routes of the client portal's areas: each is the area's top-level screen. */
export type ClientAreaPath =
  "/portal" | "/hotels" | "/portal/wedding" | "/account" | "/portal/chat";

export interface ClientArea {
  readonly key: ClientAreaKey;
  readonly label: string;
  readonly icon: IconName;
  readonly href: ClientAreaPath;
  /**
   * Not open yet (Wedding and Approvals until AMPM is appointed). It still opens a page: the one that
   * shows what is inside and who to ask (docs/design/festival-night.md §8).
   */
  readonly locked?: boolean | undefined;
}

/**
 * The client's five areas, on the phone's tab bar and in the portal's top navigation.
 * "/portal" is Home; Hotels holds the search, the saved hotels and what was asked of them.
 */
export const CLIENT_AREAS: readonly ClientArea[] = [
  { key: "home", label: "Home", icon: "home", href: "/portal" },
  { key: "hotels", label: "Hotels", icon: "hotel", href: "/hotels" },
  { key: "wedding", label: "Wedding", icon: "heart", href: "/portal/wedding", locked: true },
  { key: "approvals", label: "Approvals", icon: "stamp", href: "/portal/wedding", locked: true },
  { key: "more", label: "More", icon: "menu", href: "/account" },
];

/**
 * Live chat, beside the portal's top navigation (C8, D-222): on a phone it opens from the home's chat
 * card, and its screens sit under Home.
 */
export const CHAT_AREA: ClientArea = {
  key: "chat",
  label: "Chat with AMPM",
  icon: "message",
  href: "/portal/chat",
};

/** The pages about a hotel the client has asked: they sit in Hotels, wherever they are in the address. */
const ASKED_HOTEL_ROUTES = ["/portal/requests", "/portal/proposals"];

/** The area whose screen is showing, from the path: "/hotels/saved" and "/portal/requests" are in Hotels. */
export function activeClientArea(pathname: string): ClientArea | undefined {
  if (ASKED_HOTEL_ROUTES.some((route) => isOnRoute(pathname, route)))
    return CLIENT_AREAS.find((area) => area.key === "hotels");
  return CLIENT_AREAS.filter((area) => isOnRoute(pathname, area.href)).reduce<
    ClientArea | undefined
  >((best, area) => (area.href.length > (best?.href.length ?? 0) ? area : best), undefined);
}
