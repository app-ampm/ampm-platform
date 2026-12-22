import { View } from "react-native";

import type { DestinationBrowseItem } from "@ampm/core";
import { Card, PhotoPlaceholder, Row, Text, sceneFor, type PageLink } from "@ampm/ui";

import { hotelCountLabel } from "./hotels.format";
import { placeRegion } from "./places.format";

export interface DestinationTileProps extends PageLink {
  readonly item: DestinationBrowseItem;
}

/**
 * A place on the places page (Portal-Places): its picture on a paper card, its name, how many hotels it
 * has and where it is. The whole card opens the place. The home draws a smaller night card (`PlaceCard`).
 *
 *   <DestinationTile item={udaipur} {...linkTo(udaipur)} />
 */
export function DestinationTile({ item, ...link }: DestinationTileProps) {
  const hotels = hotelCountLabel(item.hotelCount, false);
  const region = placeRegion(item);
  return (
    <Card
      tone="paper"
      padding="none"
      {...link}
      accessibilityLabel={[item.name, hotels, region].filter(Boolean).join(", ")}
      className="grow rounded-3xl"
    >
      <PhotoPlaceholder
        scene={sceneFor(item.name)}
        place={item.name}
        className="h-40 w-full rounded-none md:h-52"
      />
      <View className="gap-1 px-5.5 pb-5 pt-4">
        <Row gap={2.5} align="center">
          <Text variant="heading" numberOfLines={1} className="flex-1 md:text-3xl">
            {item.name}
          </Text>
          <Text weight="bold" tone="muted" className="text-md">
            {hotels}
          </Text>
        </Row>
        {region ? <Text weight="semibold">{region}</Text> : null}
      </View>
    </Card>
  );
}
