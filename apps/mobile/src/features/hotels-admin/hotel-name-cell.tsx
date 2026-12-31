import { View } from "react-native";

import { PhotoPanel, Row, Text } from "@ampm/ui";

export interface HotelThumbProps {
  readonly name: string;
}

/**
 * What leads a hotel's row: its first letter on a plain panel, as the staff lists carry no photo.
 *
 *   <HotelThumb name="Raj Niwas Palace" />
 */
export function HotelThumb({ name }: HotelThumbProps) {
  return <PhotoPanel name={name} isSmall className="h-12 w-16 shrink-0 rounded" />;
}

export interface HotelNameCellProps extends HotelThumbProps {
  /** Where it is; null while the places load. */
  readonly place?: string | null | undefined;
  /** A line under the name instead of the place. */
  readonly detail?: string | undefined;
}

/**
 * A hotel as the first cell of a team table (Admin-Hotels, Admin-Checks): its first letter, its name
 * and where it is.
 *
 *   <HotelNameCell name={item.hotelName} place={item.destinationName} />
 */
export function HotelNameCell({ name, place, detail }: HotelNameCellProps) {
  const under = detail ?? place;
  return (
    <Row gap={3.5}>
      <HotelThumb name={name} />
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
