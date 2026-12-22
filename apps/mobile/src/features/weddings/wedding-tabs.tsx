import { useRouter, type Href } from "expo-router";

import type { WeddingProjectStaffView } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { useWeddingPlacesPermissions } from "./use-wedding-places-permissions";
import { weddingHotelsHref, weddingHref, weddingPeopleHref } from "./weddings.format";

/** The parts of a wedding, each a page of its own. */
export type WeddingSection = "overview" | "people" | "hotels";

interface Tab {
  readonly value: WeddingSection;
  readonly label: string;
  readonly href: Href;
}

export interface WeddingTabsProps {
  readonly wedding: WeddingProjectStaffView;
  /** The part this page shows; its tab is the selected one. */
  readonly section: WeddingSection;
}

/**
 * The parts of a wedding the person may open (Admin-Members); nothing for someone with only the first. A
 * tab replaces the page rather than stacking it, so back always returns to the weddings.
 *
 *   <WeddingTabs wedding={wedding} section="people" />
 */
export function WeddingTabs({ wedding, section }: WeddingTabsProps) {
  const router = useRouter();
  const people = useWeddingPeoplePermissions(wedding);
  const places = useWeddingPlacesPermissions(wedding);
  const all: readonly (Tab & { readonly canOpen: boolean })[] = [
    { value: "overview", label: "Overview", href: weddingHref(wedding.id), canOpen: true },
    {
      value: "people",
      label: "People",
      href: weddingPeopleHref(wedding.id),
      canOpen: people.canOpen,
    },
    {
      value: "hotels",
      label: "Hotels",
      href: weddingHotelsHref(wedding.id),
      canOpen: places.canOpen,
    },
  ];
  const tabs = all.filter(({ canOpen }) => canOpen);
  if (tabs.length === 1) return null;
  const open = (value: string): void => {
    const tab = tabs.find((each) => each.value === value);
    if (tab && tab.value !== section) router.replace(tab.href);
  };
  return (
    <SegmentedControl
      variant="tabs"
      scrollable
      accessibilityLabel="Parts of the wedding"
      options={tabs}
      value={section}
      onChange={open}
      testID="wedding-tabs"
    />
  );
}
