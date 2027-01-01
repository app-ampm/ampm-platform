import type { DestinationBrowseItem } from "@ampm/core";
import { Photo, placePhoto, type PageLink } from "@ampm/ui";

import { PhotoTile } from "@/components/photo-tile";

import { hotelCountLabel } from "./hotels.format";
import { placeWhere } from "./places.format";

export interface DestinationTileProps extends PageLink {
  readonly item: DestinationBrowseItem;
}

/**
 * A place on the places page (ADests): its picture, its name, how many hotels it has and where it is. The whole of it
 * opens the place. The home draws a smaller one (`PlaceCard`).
 *
 *   <DestinationTile item={udaipur} {...linkTo(udaipur)} />
 */
export function DestinationTile({ item, ...link }: DestinationTileProps) {
  return (
    <PhotoTile
      size="lg"
      picture={<Photo name={placePhoto(item.name)} className="h-52 w-full rounded lg:h-72" />}
      name={item.name}
      end={hotelCountLabel(item.hotelCount, false)}
      detail={placeWhere(item) || undefined}
      {...link}
    />
  );
}
