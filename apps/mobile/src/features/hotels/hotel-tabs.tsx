import { SegmentedControl } from "@ampm/ui";

import type { HotelSection, HotelSectionTab } from "./hotel-page.format";

export interface HotelTabsProps {
  readonly tabs: readonly HotelSectionTab[];
  readonly current: HotelSection;
  readonly onPick: (section: HotelSection) => void;
}

/** The page's tabs, only for the parts the hotel has; one part needs no tabs. */
export function HotelTabs({ tabs, current, onPick }: HotelTabsProps) {
  if (tabs.length < 2) return null;
  return (
    <SegmentedControl
      variant="tabs"
      scrollable
      accessibilityLabel="Hotel sections"
      options={tabs}
      value={current}
      onChange={(value) => {
        const tab = tabs.find((candidate) => candidate.value === value);
        if (tab) onPick(tab.value);
      }}
    />
  );
}
