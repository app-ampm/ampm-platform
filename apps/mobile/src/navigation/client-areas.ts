import { hasOwnWedding, hasSampleWedding } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import type { IconName } from "@ampm/ui";

import { isOnRoute } from "./routes";

export type ClientAreaKey = "home" | "hotels" | "enquiries" | "wedding" | "more" | "chat";

/** The routes of the client portal's areas: each is the area's top-level screen. */
export type ClientAreaPath =
  "/portal" | "/hotels" | "/portal/requests" | "/portal/wedding" | "/account" | "/portal/chat";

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

/**
 * The client's five areas, on the phone's tab bar and in the portal's top navigation. The boards draw
 * Approvals where Enquiries is: until a wedding opens there is nothing to approve, and both locked tabs
 * would open the same page. Approvals takes its place back when the wedding's screens are built.
 */
export const CLIENT_AREAS: readonly ClientArea[] = [
  { key: "home", label: "Home", icon: "home", href: "/portal" },
  { key: "hotels", label: "Hotels", icon: "hotel", href: "/hotels" },
  {
    key: "enquiries",
    label: "Enquiries",
    icon: "clipboard",
    href: "/portal/requests",
    also: ["/portal/proposals"],
  },
  { key: "wedding", label: "Wedding", icon: "heart", href: "/portal/wedding", locked: true },
  { key: "more", label: "More", icon: "menu", href: "/account", also: ["/portal/plan"] },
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

/**
 * The areas a person sees: a demo has no enquiries of its own (AMPM asks no hotel for it), and an
 * account whose plan does not hold them sees the tab locked, on the page that says what opens it. The
 * Wedding tab opens for a client whose wedding AMPM plans (D-315), and for a demo on the sample one (D-316).
 * All five until `/me` answers.
 */
export function clientAreasFor(me: MeResponse | undefined): readonly ClientArea[] {
  if (!me) return CLIENT_AREAS;
  const isLocked: Partial<Record<ClientAreaKey, boolean>> = {
    enquiries: !me.entitlements.modules.includes("hotel_assistance"),
    wedding: !hasOwnWedding(me) && !hasSampleWedding(me),
  };
  const isDemo = me.principal.type === "demo";
  return CLIENT_AREAS.filter(({ key }) => !isDemo || key !== "enquiries").map((area) => ({
    ...area,
    locked: isLocked[area.key] ?? area.locked,
  }));
}

/** The area whose screen is showing, from the path: the closest of its routes the path is on. */
export function activeClientArea(pathname: string): ClientArea | undefined {
  const reach = ({ href, also = [] }: ClientArea) =>
    Math.max(
      0,
      ...[href, ...also].filter((route) => isOnRoute(pathname, route)).map((r) => r.length),
    );
  return CLIENT_AREAS.reduce<ClientArea | undefined>(
    (best, area) => (reach(area) > (best ? reach(best) : 0) ? area : best),
    undefined,
  );
}
