import { useState } from "react";
import { View } from "react-native";

import { figureText, type HotelVenueClientView } from "@ampm/core";
import { DataTable, Row, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { publishedArea } from "./hotel-detail.format";
import { venueHold, venueMoreLines } from "./hotel-page.format";
import { venueKindLine } from "./hotels.format";

export interface HotelVenueTableProps {
  readonly venues: readonly HotelVenueClientView[];
  readonly guests: number | null;
}

/** What the table has no column for, under it: each venue in the hotel's words, and how it seats people. */
function VenueNotes({ venues }: Pick<HotelVenueTableProps, "venues">) {
  const notes = venues
    .map((venue) => ({ venue, lines: venueMoreLines(venue, { withArea: false }) }))
    .filter(({ lines }) => lines.length > 0);
  if (notes.length === 0) return null;
  return (
    <Stack gap={4} testID="hotel-venue-notes">
      {notes.map(({ venue, lines }) => (
        <Stack key={venue.id} gap={1}>
          <Text weight="bold">{venue.name}</Text>
          {lines.map((line) => (
            <Text key={line} tone="muted" className="text-md">
              {line}
            </Text>
          ))}
        </Stack>
      ))}
    </Stack>
  );
}

function HoldsCell({
  venue,
  venues,
  guests,
}: HotelVenueTableProps & { readonly venue: HotelVenueClientView }) {
  const { count, fits } = venueHold(venue, venues, guests);
  if (count === null) return <Text tone="muted">On request</Text>;
  return (
    <Row gap={2} align="center" wrap>
      <Text weight="extrabold" className="text-lg tabular-nums">
        {figureText(count)}
      </Text>
      {fits === null ? null : (
        <Text weight="semibold" tone={fits ? "accent" : "muted"} className="text-md">
          {fits && guests !== null ? `fits ${figureText(guests)}` : "smaller function"}
        </Text>
      )}
    </Row>
  );
}

/** The columns' shares of the card, in the board's order; the area stands where it draws a rent per venue. */
const SHARES = { venue: 1.5, kind: 1, holds: 1.1, area: 0.9 } as const;
const SHARE_TOTAL = SHARES.venue + SHARES.kind + SHARES.holds + SHARES.area;
/** Until the card is measured: the narrowest it gets at a desk (1024). */
const FALLBACK_WIDTH = 520;

/**
 * The columns, with what the client view carries: the hotel sends no rent per venue (that is a rate, in the
 * card beside), so the last column is the floor area. A column that grows would widen to its longest line
 * instead of wrapping it, so every column takes its share of the measured width.
 */
function venueColumns(
  width: number,
  { venues, guests }: HotelVenueTableProps,
): DataTableColumn<HotelVenueClientView>[] {
  const share = (part: number) => Math.floor((width * part) / SHARE_TOTAL);
  return [
    {
      key: "venue",
      header: "Venue",
      width: share(SHARES.venue),
      render: (venue) => (
        <Text weight="extrabold" className="text-lg">
          {venue.name}
        </Text>
      ),
    },
    {
      key: "kind",
      header: "Kind",
      width: share(SHARES.kind),
      render: (venue) => <Text>{venueKindLine(venue)}</Text>,
    },
    {
      key: "holds",
      header: "Holds",
      width: share(SHARES.holds),
      render: (venue) => <HoldsCell venue={venue} venues={venues} guests={guests} />,
    },
    {
      key: "area",
      header: "Floor area",
      width: share(SHARES.area),
      render: (venue) => (
        <Text weight="bold" className="tabular-nums">
          {publishedArea(venue.areaSqm, venue.areaSqft) ?? "Not given"}
        </Text>
      ),
    },
  ];
}

/** The venues at a desk (Portal-Hotel): what each is, how many it holds and whether everyone fits. */
export function HotelVenueTable(props: HotelVenueTableProps) {
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  return (
    <Stack gap={6}>
      {/* The cells keep their own room at the sides, so the first column's words line up with the name. */}
      <View
        className="-mx-3.5"
        onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}
      >
        <DataTable
          columns={venueColumns(width, props)}
          rows={props.venues}
          keyExtractor={(venue) => venue.id}
          testID="hotel-venue-table"
        />
      </View>
      <VenueNotes venues={props.venues} />
    </Stack>
  );
}
