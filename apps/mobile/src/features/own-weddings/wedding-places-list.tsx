import { View } from "react-native";

import type { ClientWeddingDetail } from "@ampm/core";
import { Icon, ListItem, PhotoPlaceholder, sceneFor, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { hotelRoleLabel } from "@/features/weddings/wedding-places.format";
import { usePageLink } from "@/navigation/use-page-link";

type HotelOf = ClientWeddingDetail["hotels"][number];
type VenueOf = ClientWeddingDetail["venues"][number];

/** One of its hotels, opening its page. */
function HotelRow({ hotel, isFirst }: { readonly hotel: HotelOf; readonly isFirst: boolean }) {
  const link = usePageLink();
  const { id, name, destinationName, role } = hotel;
  return (
    <ListItem
      tone="plain"
      title={name}
      titleLines={2}
      subtitle={`${hotelRoleLabel(role)}, ${destinationName}`}
      leading={
        <PhotoPlaceholder scene={sceneFor(destinationName, id)} className="h-14 w-16 rounded" />
      }
      showChevron
      {...link({ pathname: "/hotels/[id]", params: { id } })}
      className={isFirst ? "border-t-0" : undefined}
      testID={`own-wedding-hotel-${id}`}
    />
  );
}

/** A venue outside them: where it is, and no page to open. */
function VenueRow({ venue, isFirst }: { readonly venue: VenueOf; readonly isFirst: boolean }) {
  return (
    <ListItem
      tone="plain"
      title={venue.name}
      titleLines={2}
      subtitle={venue.address ?? "Outside the hotel"}
      leading={
        <View className="h-14 w-16 items-center justify-center rounded bg-surface-elevated">
          <Icon name="map-pin" />
        </View>
      }
      className={isFirst ? "border-t-0" : undefined}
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
    <Panel title="Where it happens" testID="own-wedding-places">
      {hotels.length + venues.length === 0 ? (
        <Text tone="muted">The hotel shows here once it’s settled.</Text>
      ) : null}
      <View>
        {hotels.map((hotel, index) => (
          <HotelRow key={hotel.id} hotel={hotel} isFirst={index === 0} />
        ))}
        {venues.map((venue, index) => (
          <VenueRow key={venue.id} venue={venue} isFirst={index + hotels.length === 0} />
        ))}
      </View>
    </Panel>
  );
}
