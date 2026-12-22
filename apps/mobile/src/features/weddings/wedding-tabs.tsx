import { useRouter, type Href } from "expo-router";

import type { WeddingProjectStaffView } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { weddingHref, weddingPeopleHref } from "./weddings.format";

/** The parts of a wedding, each a page of its own. */
export type WeddingSection = "overview" | "people";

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
  const { canOpen } = useWeddingPeoplePermissions(wedding);
  if (!canOpen) return null;
  const tabs: readonly Tab[] = [
    { value: "overview", label: "Overview", href: weddingHref(wedding.id) },
    { value: "people", label: "People", href: weddingPeopleHref(wedding.id) },
  ];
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
