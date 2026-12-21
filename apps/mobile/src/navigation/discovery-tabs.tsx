import { useRouter, type Href } from "expo-router";

import { useMe, useSavedHotels } from "@ampm/api-client";
import { HOTEL_COMPARE_MAX, HOTEL_COMPARE_MIN, type SavedHotelView } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { useWindowClass } from "./use-window-class";

/** The pages of the portal's hotel search, over which the tabs run. */
export type DiscoveryPage = "venue" | "places" | "search" | "compare" | "enquiries";

/**
 * Where "Compare" goes: straight to the table for the two to four hotels it can hold, otherwise to the
 * saved hotels, where the client picks them.
 */
export function compareHref(saved: readonly SavedHotelView[]): Href {
  if (saved.length < HOTEL_COMPARE_MIN || saved.length > HOTEL_COMPARE_MAX) return "/hotels/saved";
  return {
    pathname: "/hotels/compare",
    params: { ids: saved.map(({ hotel }) => hotel.id).join(",") },
  };
}

interface TabStripProps {
  readonly current: DiscoveryPage;
  readonly canSave: boolean;
  readonly canAsk: boolean;
}

function TabStrip({ current, canSave, canAsk }: TabStripProps) {
  const router = useRouter();
  const saved = useSavedHotels();
  const pages: readonly { value: DiscoveryPage; label: string; href: Href; open: boolean }[] = [
    { value: "venue", label: "Find a venue", href: "/portal", open: true },
    { value: "places", label: "Places", href: "/hotels/destinations", open: true },
    { value: "search", label: "Search", href: "/hotels", open: true },
    { value: "compare", label: "Compare", href: compareHref(saved.items), open: canSave },
    { value: "enquiries", label: "My enquiries", href: "/portal/requests", open: canAsk },
  ];
  const offered = pages.filter((page) => page.open);
  return (
    <SegmentedControl
      variant="nav"
      accessibilityLabel="Hotel pages"
      options={offered}
      value={current}
      onChange={(value) => {
        const page = offered.find((candidate) => candidate.value === value);
        if (page && page.value !== current) router.dismissTo(page.href);
      }}
      testID="discovery-tabs"
    />
  );
}

/**
 * The portal's hotel pages side by side over each of them, from 768: a phone reaches them from its home,
 * its Hotels tab and the pages themselves. Only for a client whose search is open, and only the pages
 * their plan holds.
 *
 *   <DiscoveryTabs current="places" />
 */
export function DiscoveryTabs({ current }: { readonly current: DiscoveryPage }) {
  const { isWide } = useWindowClass();
  const me = useMe();
  if (!isWide || me.data?.principal.type !== "client") return null;
  const { modules, hotelReach } = me.data.entitlements;
  if (!hotelReach.includes("all_hotels")) return null;
  return (
    <TabStrip
      current={current}
      canSave={modules.includes("saved_hotels")}
      canAsk={modules.includes("hotel_assistance")}
    />
  );
}
