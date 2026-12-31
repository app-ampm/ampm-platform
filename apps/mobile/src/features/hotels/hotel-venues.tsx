import { View } from "react-native";

import type { HotelVenueClientView } from "@ampm/core";
import { Grid, Icon, Section, Text, VenueScale, VenueScaleKey, useLayoutAt } from "@ampm/ui";

import {
  venueFit,
  venueMoreLines,
  venueNumbersLine,
  venuePlaceLine,
  venuesLead,
  venueViews,
} from "./hotel-venues.format";

interface VenueProps {
  readonly venue: HotelVenueClientView;
  readonly guests: number | null;
}

/** Whether everyone fits, in words beside a tick, or in gold where they do not. */
function FitLine({ venue, guests }: VenueProps) {
  const fit = venueFit(venue, guests);
  if (!fit) return null;
  const tone = fit.isTooSmall ? "accent" : "primary";
  return (
    <View className="flex-row items-center gap-1.5 pt-1.5">
      <Icon name={fit.isTooSmall ? "alert-circle" : "check"} size="sm" tone="accent" />
      <Text variant="label" tone={tone}>
        {fit.text}
      </Text>
    </View>
  );
}

/** A venue in words: what it is, its size, how many it takes, and what else the hotel said of it. */
function VenueWords({ venue, guests }: VenueProps) {
  const numbers = venueNumbersLine(venue);
  return (
    <View testID={`hotel-venue-${venue.id}`}>
      <Text variant="heading" aria-level={3}>
        {venue.name}
      </Text>
      <Text variant="bodySmall" className="pt-1.5 lg:text-sm">
        {venuePlaceLine(venue)}
      </Text>
      <Text variant="bodySmall" className="lg:text-sm">
        {numbers || "The hotel hasn’t said how many it takes"}
      </Text>
      <FitLine venue={venue} guests={guests} />
      <View className="gap-1 pt-1.5">
        {venueMoreLines(venue).map((line) => (
          <Text key={line} variant="bodySmall" tone="muted" className="lg:text-sm">
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

export interface HotelVenuesProps {
  readonly venues: readonly HotelVenueClientView[];
  readonly guests: number | null;
}

/**
 * The hotel's venues drawn at one scale, with a circle for each table of ten and the guests' tables in gold, so a family
 * sees which room is theirs (AHotel). A venue without a length and a width has its name and its numbers alone.
 */
export function HotelVenues({ venues, guests }: HotelVenuesProps) {
  const { drawn, undrawn } = venueViews(venues);
  const isDrawn = drawn.length > 0;
  const isDesk = useLayoutAt("lg");
  const key = drawn.some(({ tables }) => tables !== null) ? (
    <VenueScaleKey hasGuests={guests !== null} />
  ) : null;
  return (
    <Section
      title={isDrawn ? "The venues, to scale" : "The venues"}
      size="lg"
      lead={venuesLead(isDrawn, guests)}
      trailing={isDesk ? key : undefined}
      testID="hotel-venues"
    >
      {isDesk ? null : key}
      {isDrawn ? (
        <VenueScale
          venues={drawn}
          guests={guests}
          renderWords={({ venue }) => <VenueWords venue={venue} guests={guests} />}
        />
      ) : null}
      {undrawn.length > 0 ? (
        <Grid columns={{ base: 1, md: 2, lg: 4 }} gap={8}>
          {undrawn.map((venue) => (
            <View key={venue.id} className="border-t border-subtle pt-5">
              <VenueWords venue={venue} guests={guests} />
            </View>
          ))}
        </Grid>
      ) : null}
    </Section>
  );
}
