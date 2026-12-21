import type { ReactNode } from "react";
import { ScrollView } from "react-native";

import { figureText } from "@ampm/core";
import { FilterChip, Row, type IconName } from "@ampm/ui";

import type { HotelFilters } from "./hotels.format";

export interface HotelFilterChipsProps {
  readonly filters: HotelFilters;
  readonly onChange: (next: HotelFilters) => void;
  /** The account keeps saved hotels, so "Saved" is offered. */
  readonly canSave: boolean;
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
  readonly icon?: IconName | undefined;
  readonly testID?: string | undefined;
}

function quickFilters(props: Omit<HotelFilterChipsProps, "children" | "scrolls">): QuickFilter[] {
  const { filters, canSave, guests } = props;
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
    canSave
      ? {
          label: "Saved",
          isOn: filters.savedOnly ?? false,
          next: { ...filters, savedOnly: filters.savedOnly ? undefined : true },
          testID: "hotel-filter-saved",
        }
      : null,
  ];
  return chips.filter((chip) => chip !== null);
}

/**
 * The search's quick switches (App-Search, Portal-Search): each one that is on turns peacock with a tick.
 * The rest are in the filter sheet.
 */
export function HotelFilterChips({ children, scrolls, ...props }: HotelFilterChipsProps) {
  const chips = (
    <>
      {quickFilters(props).map(({ label, isOn, next, testID }) => (
        <FilterChip
          key={label}
          kind="filter"
          label={label}
          selected={isOn}
          onPress={() => props.onChange(next)}
          testID={testID}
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
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityLabel="Search filters"
      // To the screen's edges, so a chip leaves the page rather than stopping short of it; 4 above and
      // below keep the chips' 44 targets, which a sideways scroll would clip.
      className="-mx-4.5 grow-0"
      contentContainerClassName="gap-2 px-4.5 py-1"
    >
      {chips}
    </ScrollView>
  );
}
