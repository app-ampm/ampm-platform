import type { DestinationBrowseItem } from "@ampm/core";
import { Photo, placePhoto, type PageLink } from "@ampm/ui";

import { PhotoTile } from "@/components/photo-tile";

import { hotelCountLabel } from "./hotels.format";
import { placeWhere } from "./places.format";

export interface PlaceCardProps extends PageLink {
  readonly item: DestinationBrowseItem;
}

/** A place to start from (AStart): its picture, its name, how many hotels it has and where it is. */
export function PlaceCard({ item, ...link }: PlaceCardProps) {
  return (
    <PhotoTile
      size="lg"
      picture={<Photo name={placePhoto(item.name)} className="h-36 w-full rounded-md md:h-48" />}
      name={item.name}
      end={hotelCountLabel(item.hotelCount, false)}
      detail={placeWhere(item) || undefined}
      {...link}
      testID={`place-${item.id}`}
    />
  );
}
