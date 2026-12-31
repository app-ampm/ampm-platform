import type { ReactNode } from "react";

import { FilterChip, Row } from "@ampm/ui";

import type { HotelFilters } from "./hotels.format";

export interface HotelFilterChipsProps {
  readonly filters: HotelFilters;
  readonly onChange: (next: HotelFilters) => void;
  /** Chips after these: compare, and what else the page switches. */
  readonly children?: ReactNode;
}

/** The rooms a hotel needs for a wedding’s guests to sleep under one roof, or nearly. */
const LARGE_HOTEL = 100;

interface QuickFilter {
  readonly label: string;
  readonly isOn: boolean;
  readonly next: HotelFilters;
}

function quickFilters(filters: HotelFilters): QuickFilter[] {
  const isOutdoor = filters.venueSetting === "outdoor";
  const isIndoor = filters.venueSetting === "indoor";
  const isLarge = filters.minRooms === LARGE_HOTEL;
  return [
    {
      label: "Rates checked",
      isOn: filters.verifiedRatesOnly ?? false,
      next: { ...filters, verifiedRatesOnly: filters.verifiedRatesOnly ? undefined : true },
    },
    {
      label: "Outdoor venue",
      isOn: isOutdoor,
      next: { ...filters, venueSetting: isOutdoor ? undefined : "outdoor" },
    },
    {
      label: "Indoor venue",
      isOn: isIndoor,
      next: { ...filters, venueSetting: isIndoor ? undefined : "indoor" },
    },
    {
      label: "5-star",
      isOn: filters.star === "5",
      next: { ...filters, star: filters.star === "5" ? undefined : "5" },
    },
    {
      label: `${LARGE_HOTEL}+ rooms`,
      isOn: isLarge,
      next: { ...filters, minRooms: isLarge ? undefined : LARGE_HOTEL },
    },
  ];
}

/**
 * The search's quick switches at a desk (AHotels): each one that is on is brown with a gold line and a tick. The rest are
 * in the filter sheet, which is where a phone has all of them.
 */
export function HotelFilterChips({ children, ...props }: HotelFilterChipsProps) {
  return (
    <Row gap={2} wrap className="flex-1" accessibilityLabel="Search filters">
      {quickFilters(props.filters).map(({ label, isOn, next }) => (
        <FilterChip
          key={label}
          kind="filter"
          label={label}
          selected={isOn}
          onPress={() => props.onChange(next)}
        />
      ))}
      {children}
    </Row>
  );
}
