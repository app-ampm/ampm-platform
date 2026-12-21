import type { DestinationBrowseItem } from "@ampm/core";
import { Card, PhotoPlaceholder, Text, sceneFor } from "@ampm/ui";
import { View } from "react-native";

import { hotelCountLabel } from "./hotels.format";

export interface PlaceCardProps {
  readonly item: DestinationBrowseItem;
  readonly onPress: () => void;
}

/**
 * A place to start from on the client's home: its picture, its name and how many hotels it has. The
 * places page draws the larger paper card (`DestinationTile`).
 */
export function PlaceCard({ item, onPress }: PlaceCardProps) {
  const hotels = hotelCountLabel(item.hotelCount, false);
  return (
    <Card
      padding="none"
      onPress={onPress}
      accessibilityLabel={`${item.name}, ${hotels}`}
      testID={`place-${item.id}`}
    >
      <PhotoPlaceholder
        scene={sceneFor(item.name)}
        place={item.name}
        className="h-28 w-full rounded-none md:h-36"
      />
      <View className="gap-0.5 px-4.5 pb-4 pt-3">
        <Text variant="heading" numberOfLines={1}>
          {item.name}
        </Text>
        <Text variant="bodySmall" tone="muted">
          {hotels}
        </Text>
      </View>
    </Card>
  );
}
