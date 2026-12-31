import type { Href } from "expo-router";

import { useMe } from "@ampm/api-client";
import {
  HOTEL_COMPARE_MAX,
  HOTEL_COMPARE_MIN,
  type MeResponse,
  type SavedHotelView,
} from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { useAreaNavigation } from "./use-area-navigation";

/** The pages of the hotel search. */
export type DiscoveryPage = "search" | "places" | "saved";

const TABS: readonly {
  readonly value: DiscoveryPage;
  readonly label: string;
  readonly href: Href;
}[] = [
  { value: "search", label: "Search", href: "/hotels" },
  { value: "places", label: "Places", href: "/hotels/destinations" },
  { value: "saved", label: "Saved", href: "/hotels/saved" },
];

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

/**
 * The tabs run over the hotel pages of a client whose search is open, and of a demo, who keeps hotels
 * out of the few it sees.
 */
const hasTabs = (me: MeResponse | undefined): me is MeResponse => {
  if (me?.principal.type === "demo") return true;
  return me?.principal.type === "client" && me.entitlements.hotelReach.includes("all_hotels");
};

/**
 * Whether the hotel pages carry their tabs for the person signed in: where they do, a page needs no way
 * back of its own on a phone.
 */
export function useHasDiscoveryTabs(): boolean {
  return hasTabs(useMe().data);
}

/**
 * The hotel pages side by side over each of them, at every width: the search, the places and the saved
 * hotels, so what a client kept is always a press away. Only where the search is open (a client's
 * plan, a demo), and only the pages the person's access holds.
 *
 *   <DiscoveryTabs current="places" />
 */
export function DiscoveryTabs({ current }: { readonly current: DiscoveryPage }) {
  const { open } = useAreaNavigation();
  const me = useMe().data;
  if (!hasTabs(me)) return null;
  const canSave = me.entitlements.modules.includes("saved_hotels");
  const offered = TABS.filter(({ value }) => value !== "saved" || canSave);
  return (
    <SegmentedControl
      variant="nav"
      accessibilityLabel="Hotel pages"
      options={offered}
      value={current}
      onChange={(value) => {
        const tab = offered.find((candidate) => candidate.value === value);
        if (tab) open(tab.href);
      }}
      testID="discovery-tabs"
    />
  );
}
