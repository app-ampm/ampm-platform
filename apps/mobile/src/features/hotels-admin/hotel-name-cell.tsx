import { View } from "react-native";

import { PhotoPlaceholder, Row, sceneFor, Text } from "@ampm/ui";

export interface HotelThumbProps {
  readonly hotelId: string;
  /** Where the hotel is, which picks its drawing; null while the places load. */
  readonly place: string | null;
}

/**
 * The small drawing of a hotel's place that leads its row. The staff lists carry no photo, and a drawing
 * says nothing about how the hotel looks, so it is decoration here.
 *
 *   <HotelThumb hotelId={hotel.id} place="Udaipur" />
 */
export function HotelThumb({ hotelId, place }: HotelThumbProps) {
  return (
    <PhotoPlaceholder
      scene={sceneFor(place, hotelId)}
      className="h-12 w-16 shrink-0 overflow-hidden rounded"
    />
  );
}

export interface HotelNameCellProps extends HotelThumbProps {
  readonly name: string;
  /** A quieter line under the name; the place by default. */
  readonly detail?: string | undefined;
}

/**
 * A hotel as the first cell of a team table (Admin-Hotels, Admin-Checks): its place's drawing, its name
 * and where it is.
 *
 *   <HotelNameCell hotelId={item.hotelId} name={item.hotelName} place={item.destinationName} />
 */
export function HotelNameCell({ hotelId, name, place, detail }: HotelNameCellProps) {
  const under = detail ?? place;
  return (
    <Row gap={3.5}>
      <HotelThumb hotelId={hotelId} place={place} />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={2} className="text-lg">
          {name}
        </Text>
        {under ? (
          <Text tone="muted" className="text-md">
            {under}
          </Text>
        ) : null}
      </View>
    </Row>
  );
}
