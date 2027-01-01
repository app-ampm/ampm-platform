import { View } from "react-native";

import type { ClientWeddingDetail } from "@ampm/core";
import { Icon, ListItem, PhotoPanel, Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { hotelRoleLabel } from "@/features/weddings/wedding-places.format";
import { usePageLink } from "@/navigation/use-page-link";

type HotelOf = ClientWeddingDetail["hotels"][number];
type VenueOf = ClientWeddingDetail["venues"][number];

/** One of its hotels, opening its page. */
function HotelRow({ hotel }: { readonly hotel: HotelOf }) {
  const link = usePageLink();
  const { id, name, destinationName, role } = hotel;
  return (
    <ListItem
      tone="plain"
      title={name}
      titleLines={2}
      subtitle={`${hotelRoleLabel(role)}, ${destinationName}`}
      leading={<PhotoPanel name={name} isSmall className="h-13 w-16 rounded md:h-15.5 md:w-21" />}
      trailing={<Icon name="arrow-right" size="sm" tone="accent" />}
      {...link({ pathname: "/hotels/[id]", params: { id } })}
      testID={`own-wedding-hotel-${id}`}
    />
  );
}

/** A venue outside them: where it is, and no page to open. */
function VenueRow({ venue }: { readonly venue: VenueOf }) {
  return (
    <ListItem
      tone="plain"
      title={venue.name}
      titleLines={2}
      subtitle={venue.address ?? "Outside the hotel"}
      leading={
        <View className="h-13 w-16 items-center justify-center rounded bg-surface-inset md:h-15.5 md:w-21">
          <Icon name="map-pin" tone="accent" />
        </View>
      }
      testID={`own-wedding-venue-${venue.id}`}
    />
  );
}

/**
 * Where the wedding happens (CP-21): its hotels, each opening its page, then the venues outside them. The
 * team's notes and the people to ring at a venue are not the family's to read, and not sent.
 */
export function WeddingPlacesList({ wedding }: { readonly wedding: ClientWeddingDetail }) {
  const { hotels, venues } = wedding;
  return (
    <Section title="Where it happens" testID="own-wedding-places">
      {hotels.length + venues.length === 0 ? (
        <Text tone="muted">The hotel shows here once it’s settled.</Text>
      ) : (
        <RowList>
          {hotels.map((hotel) => (
            <HotelRow key={hotel.id} hotel={hotel} />
          ))}
          {venues.map((venue) => (
            <VenueRow key={venue.id} venue={venue} />
          ))}
        </RowList>
      )}
    </Section>
  );
}
