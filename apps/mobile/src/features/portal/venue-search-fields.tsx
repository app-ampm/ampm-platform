import { ChoiceRow, Select, type ChoiceRowLook } from "@ampm/ui";

import type { VenueSearch } from "./use-venue-search";

export interface VenueSearchFieldsProps {
  readonly search: VenueSearch;
  /** `row` in a phone's card, `bar` across a desk's. */
  readonly look: ChoiceRowLook;
}

/** Where, which nights and how many guests: each shows what is chosen and opens the way to change it. */
export function VenueSearchFields({ search, look }: VenueSearchFieldsProps) {
  return (
    <>
      <Select
        look={look}
        label="Where"
        value={search.place}
        options={search.places}
        onChange={search.setPlace}
        sheetTitle="Where will it happen?"
        testID="venue-place"
      />
      <ChoiceRow
        look={look}
        label="Nights"
        value={search.dates}
        {...search.datesPage}
        accessibilityHint="Opens your wedding’s details"
        testID="venue-dates"
      />
      <Select
        look={look}
        label="Guests"
        value={search.guests}
        options={search.guestCounts}
        onChange={search.setGuests}
        sheetTitle="How many guests?"
        testID="venue-guests"
      />
    </>
  );
}
