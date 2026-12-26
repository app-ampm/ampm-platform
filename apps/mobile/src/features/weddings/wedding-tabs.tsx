import { useRouter } from "expo-router";

import type { WeddingProjectStaffView } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { useWeddingPages } from "./use-wedding-pages";
import type { WeddingSection } from "./wedding-here";

/** The order of the tabs, for whoever has the old menu. */
const IN_ORDER: readonly WeddingSection[] = [
  "overview",
  "functions",
  "designs",
  "vendors",
  "budget",
  "invitations",
  "menus",
  "contracts",
  "payments",
  "requests",
  "approvals",
  "files",
  "people",
  "hotels",
  "rooms",
  "today",
  "run-of-show",
  "check-in",
  "roster",
  "incidents",
  "lost-and-found",
  "production",
  "readiness",
  "closing",
];

export interface WeddingTabsProps {
  readonly wedding: WeddingProjectStaffView;
  /** The part this page shows; its tab is the selected one. */
  readonly section: WeddingSection;
}

/**
 * The parts of a wedding the person may open (Admin-Members), for whoever has the old menu; nothing for someone
 * with only the first. The team's new menu lists them itself (`TeamNav`, `PagesRow`, `WeddingPageTiles`). A tab
 * replaces the page rather than stacking it, so back always returns to the weddings.
 *
 *   <WeddingTabs wedding={wedding} section="people" />
 */
export function WeddingTabs({ wedding, section }: WeddingTabsProps) {
  const router = useRouter();
  const pages = useWeddingPages(wedding);
  const tabs = IN_ORDER.flatMap((value) => pages.find((page) => page.value === value) ?? []);
  if (tabs.length === 1) return null;
  const open = (value: string): void => {
    const tab = tabs.find((each) => each.value === value);
    if (tab && tab.value !== section) router.replace(tab.hrefOf(wedding.id));
  };
  return (
    <SegmentedControl
      variant="tabs"
      scrollable
      accessibilityLabel="Parts of the wedding"
      options={tabs.map(({ value, label }) => ({ value, label }))}
      value={section}
      onChange={open}
      testID="wedding-tabs"
    />
  );
}
