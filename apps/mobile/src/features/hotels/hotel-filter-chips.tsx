import type { ReactNode } from "react";

import { figureText } from "@ampm/core";
import { FilterChip, Row, ScrollRow } from "@ampm/ui";

import type { HotelFilters } from "./hotels.format";

export interface HotelFilterChipsProps {
  readonly filters: HotelFilters;
  readonly onChange: (next: HotelFilters) => void;
  /** The number of guests to offer as a chip, where no search bar asks for it. */
  readonly guests?: number | null | undefined;
  /** Chips after these: compare, and what else the page switches. */
  readonly children?: ReactNode;
  /** One line that scrolls sideways, for a phone; otherwise they wrap. */
  readonly scrolls: boolean;
}

interface QuickFilter {
  readonly label: string;
  readonly isOn: boolean;
  readonly next: HotelFilters;
}

function quickFilters(props: Omit<HotelFilterChipsProps, "children" | "scrolls">): QuickFilter[] {
  const { filters, guests } = props;
  const isOutdoor = filters.venueSetting === "outdoor";
  const holdsGuests = guests != null && filters.minGuestCapacity === guests;
  const chips: (QuickFilter | null)[] = [
    {
      label: "Rates checked",
      isOn: filters.verifiedRatesOnly ?? false,
      next: { ...filters, verifiedRatesOnly: filters.verifiedRatesOnly ? undefined : true },
    },
    guests == null
      ? null
      : {
          label: `Holds ${figureText(guests)}+`,
          isOn: holdsGuests,
          next: { ...filters, minGuestCapacity: holdsGuests ? undefined : guests },
        },
    {
      label: "Outdoor venue",
      isOn: isOutdoor,
      next: { ...filters, venueSetting: isOutdoor ? undefined : "outdoor" },
    },
    {
      label: "5-star",
      isOn: filters.star === "5",
      next: { ...filters, star: filters.star === "5" ? undefined : "5" },
    },
  ];
  return chips.filter((chip) => chip !== null);
}

/**
 * The search's quick switches (App-Search, Portal-Search): each one that is on turns peacock with a tick.
 * The rest are in the filter sheet, and the hotels already saved have a tab of their own.
 */
export function HotelFilterChips({ children, scrolls, ...props }: HotelFilterChipsProps) {
  const chips = (
    <>
      {quickFilters(props).map(({ label, isOn, next }) => (
        <FilterChip
          key={label}
          kind="filter"
          label={label}
          selected={isOn}
          onPress={() => props.onChange(next)}
        />
      ))}
      {children}
    </>
  );
  if (!scrolls)
    return (
      <Row gap={2} wrap className="flex-1" accessibilityLabel="Search filters">
        {chips}
      </Row>
    );
  return (
    <ScrollRow bleeds accessibilityLabel="Search filters" testID="hotel-filter-chips">
      {chips}
    </ScrollRow>
  );
}
