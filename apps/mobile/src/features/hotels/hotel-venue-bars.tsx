import { figureText, type HotelVenueClientView } from "@ampm/core";
import { Icon, ProgressBar, Row, Stack, Text } from "@ampm/ui";

import { venueHold, venueMoreLines, venueNote } from "./hotel-page.format";

export interface HotelVenueBarsProps {
  readonly venues: readonly HotelVenueClientView[];
  readonly guests: number | null;
  /** Everything the hotel said about each venue, for the venues' own tab. */
  readonly detailed?: boolean | undefined;
}

function VenueBar({
  venue,
  venues,
  guests,
  detailed,
}: HotelVenueBarsProps & { readonly venue: HotelVenueClientView }) {
  const { count, share, fits } = venueHold(venue, venues, guests);
  return (
    <Stack gap={1.5} className="py-2.5" testID={`hotel-venue-${venue.id}`}>
      <Row gap={2} align="center">
        <Text weight="bold" className="flex-1">
          {venue.name}
        </Text>
        <Text weight="extrabold" className="tabular-nums">
          {count === null ? "On request" : figureText(count)}
        </Text>
        {count === null ? null : <Icon name="users" size="sm" tone="muted" />}
      </Row>
      {count === null ? null : (
        <ProgressBar
          value={share}
          tone={fits === false ? "quiet" : "highlight"}
          label={venue.name}
          valueText={`Holds ${figureText(count)}`}
        />
      )}
      <Text variant="bodySmall" tone="muted">
        {venueNote(venue, fits, guests)}
      </Text>
      {detailed
        ? venueMoreLines(venue, { withArea: true }).map((line) => (
            <Text key={line} variant="bodySmall">
              {line}
            </Text>
          ))
        : null}
    </Stack>
  );
}

/**
 * The venues on a phone, each with a bar for how many it holds against the hotel's largest: deep peacock
 * when everyone fits, quiet when it is for a smaller function.
 */
export function HotelVenueBars(props: HotelVenueBarsProps) {
  return (
    <Stack gap={0} testID="hotel-venue-bars">
      {props.venues.map((venue) => (
        <VenueBar key={venue.id} venue={venue} {...props} />
      ))}
    </Stack>
  );
}
