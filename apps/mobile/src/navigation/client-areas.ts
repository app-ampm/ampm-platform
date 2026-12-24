import { hasOwnWedding, hasSampleWedding } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import type { IconName } from "@ampm/ui";

import { isOnRoute } from "./routes";

export type ClientAreaKey =
  "home" | "hotels" | "enquiries" | "wedding" | "approvals" | "requests" | "more" | "chat";

/** The routes of the client portal's areas: each is the area's top-level screen. */
export type ClientAreaPath =
  | "/portal"
  | "/hotels"
  | "/portal/requests"
  | "/portal/wedding"
  | "/portal/approvals"
  | "/portal/wedding/requests"
  | "/account"
  | "/portal/chat";

export interface ClientArea {
  readonly key: ClientAreaKey;
  readonly label: string;
  readonly icon: IconName;
  readonly href: ClientAreaPath;
  /** Pages of the area that live elsewhere in the address: a proposal is part of its enquiry. */
  readonly also?: readonly string[] | undefined;
  /**
   * Not open yet (Wedding until AMPM plans one for them, Enquiries until the plan holds them). It still opens
   * a page: the one that shows what is inside and who to ask (docs/design/festival-night.md §8).
   */
  readonly locked?: boolean | undefined;
}

const HOME: ClientArea = { key: "home", label: "Home", icon: "home", href: "/portal" };
const HOTELS: ClientArea = { key: "hotels", label: "Hotels", icon: "hotel", href: "/hotels" };
const ENQUIRIES: ClientArea = {
  key: "enquiries",
  label: "Enquiries",
  icon: "clipboard",
  href: "/portal/requests",
  also: ["/portal/proposals"],
};
const WEDDING: ClientArea = {
  key: "wedding",
  label: "Wedding",
  icon: "heart",
  href: "/portal/wedding",
  locked: true,
};
const MORE: ClientArea = {
  key: "more",
  label: "More",
  icon: "menu",
  href: "/account",
  also: ["/portal/plan"],
};

/** The client's five areas while they look for a hotel, on the phone's tab bar and in the portal's top navigation. */
export const CLIENT_AREAS: readonly ClientArea[] = [HOME, HOTELS, ENQUIRIES, WEDDING, MORE];

/** What AMPM asked the wedding's family to decide (CP-35, D-318). A proposal is one of those things. */
export const APPROVALS_AREA: ClientArea = {
  key: "approvals",
  label: "Approvals",
  icon: "stamp",
  href: "/portal/approvals",
  also: ["/portal/proposals"],
};

/** What the family has asked AMPM (Portal-Requests), an area of its own at a desk. */
const REQUESTS_AREA: ClientArea = {
  key: "requests",
  label: "Requests",
  icon: "clipboard",
  href: "/portal/wedding/requests",
};

/** What is the same on a phone and at a desk once AMPM plans their wedding. */
const FAMILY_FIRST: readonly ClientArea[] = [
  HOME,
  { ...HOTELS, also: ["/portal/requests"] },
  WEDDING,
  APPROVALS_AREA,
];

/**
 * The five once AMPM plans their wedding (the boards' own): Approvals takes the place of Enquiries, which
 * More keeps, and which are part of finding the hotel. Their requests are in More too (CP-36, D-320).
 */
const FAMILY_AREAS: readonly ClientArea[] = [
  ...FAMILY_FIRST,
  { ...MORE, also: ["/portal/plan", REQUESTS_AREA.href] },
];

/** At a desk Requests takes the place of More, whose account the avatar opens. */
const FAMILY_DESK_AREAS: readonly ClientArea[] = [...FAMILY_FIRST, REQUESTS_AREA];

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

/** Which menu it is: a desk's has the avatar beside it, so a family's needs no More. */
export interface MenuPlace {
  readonly hasAvatar?: boolean | undefined;
}

/** The areas in their order: with a wedding of their own they are the family's. */
function areasOf(
  me: MeResponse | undefined,
  { hasAvatar = false }: MenuPlace,
): readonly ClientArea[] {
  if (!hasOwnWedding(me)) return CLIENT_AREAS;
  return hasAvatar ? FAMILY_DESK_AREAS : FAMILY_AREAS;
}

/**
 * The areas a person sees: a demo has no enquiries of its own (AMPM asks no hotel for it), and an
 * account whose plan does not hold them sees the tab locked, on the page that says what opens it. The
 * Wedding tab opens for a client whose wedding AMPM plans (D-315), and for a demo on the sample one (D-316).
 * All five until `/me` answers.
 */
export function clientAreasFor(
  me: MeResponse | undefined,
  place: MenuPlace = {},
): readonly ClientArea[] {
  if (!me) return CLIENT_AREAS;
  const isLocked: Partial<Record<ClientAreaKey, boolean>> = {
    enquiries: !me.entitlements.modules.includes("hotel_assistance"),
    wedding: !hasOwnWedding(me) && !hasSampleWedding(me),
  };
  const isDemo = me.principal.type === "demo";
  return areasOf(me, place)
    .filter(({ key }) => !isDemo || key !== "enquiries")
    .map((area) => ({
      ...area,
      locked: isLocked[area.key] ?? area.locked,
    }));
}

/** The person's area whose screen is showing, from the path: the closest of its routes the path is on. */
export function activeClientArea(
  pathname: string,
  me: MeResponse | undefined,
  place: MenuPlace = {},
): ClientArea | undefined {
  const reach = ({ href, also = [] }: ClientArea) =>
    Math.max(
      0,
      ...[href, ...also].filter((route) => isOnRoute(pathname, route)).map((r) => r.length),
    );
  return areasOf(me, place).reduce<ClientArea | undefined>(
    (best, area) => (reach(area) > (best ? reach(best) : 0) ? area : best),
    undefined,
  );
}
