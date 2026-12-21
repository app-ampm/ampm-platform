import { ChoiceRow, Select, type ChoiceRowLook } from "@ampm/ui";

import type { VenueSearch } from "./use-venue-search";

export interface VenueSearchFieldsProps {
  readonly search: VenueSearch;
  /** `row` in the phone's card, `bar` across a desk's. */
  readonly look: ChoiceRowLook;
}

/** Place, dates and guests: each shows what is chosen and opens the way to change it. */
export function VenueSearchFields({ search, look }: VenueSearchFieldsProps) {
  return (
    <>
      <Select
        look={look}
        label="Place"
        leadingIcon="map-pin"
        value={search.place}
        options={search.places}
        onChange={search.setPlace}
        sheetTitle="Where will it happen?"
        testID="venue-place"
      />
      <ChoiceRow
        look={look}
        icon="calendar"
        label="Dates"
        value={search.dates}
        onPress={search.openDates}
        accessibilityHint="Opens your wedding’s details"
        testID="venue-dates"
      />
      <Select
        look={look}
        label="Guests"
        leadingIcon="users"
        value={search.guests}
        options={search.guestCounts}
        onChange={search.setGuests}
        sheetTitle="How many guests?"
        testID="venue-guests"
      />
    </>
  );
}
