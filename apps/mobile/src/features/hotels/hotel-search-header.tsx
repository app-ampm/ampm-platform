import { Button, Row, ScreenHeader } from "@ampm/ui";

import { foundLine } from "./search.format";

export interface HotelSearchHeaderProps {
  /** The place the search is on, or "Hotels". */
  readonly title: string;
  readonly dates: string | null;
  readonly guests: number | undefined;
  /** "14 hotels", or null until the search answers. */
  readonly count: string | null;
  readonly filtersOn: number;
  readonly onOpenPlaces: () => void;
  readonly onOpenFilters: () => void;
}

/**
 * The search's title on a phone (App-Search): where, when, for how many and how many hotels, with the
 * places and the filters as round buttons beside it. The filters' button is peacock while any is on, and
 * says how many.
 */
export function HotelSearchHeader({
  title,
  dates,
  guests,
  count,
  filtersOn,
  onOpenPlaces,
  onOpenFilters,
}: HotelSearchHeaderProps) {
  return (
    <ScreenHeader
      title={title}
      titleClassName="text-5xl"
      subtitle={foundLine({ dates, guests, count }) || undefined}
      trailing={
        <Row gap={2}>
          <Button
            variant="night"
            size="sm"
            icon="map"
            accessibilityLabel="Choose a place"
            onPress={onOpenPlaces}
          />
          <Button
            variant={filtersOn > 0 ? "here" : "night"}
            size="sm"
            icon="sliders"
            accessibilityLabel={filtersOn > 0 ? `Filters, ${filtersOn} on` : "Filters"}
            onPress={onOpenFilters}
            testID="hotel-filters-button"
          />
        </Row>
      }
    />
  );
}
