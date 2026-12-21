import type { HotelView } from "@ampm/core";
import { PhotoPlaceholder, sceneFor } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

export interface SavedHotelPhotoProps {
  readonly hotel: HotelView;
  /** Size and corners: the phone row's 48 × 40 thumbnail, or a desktop column's 130 tall photo. */
  readonly className: string;
}

/** A saved hotel's cover when it has a client-visible image, else its place's drawing. */
export function SavedHotelPhoto({ hotel, className }: SavedHotelPhotoProps) {
  return hotel.coverUrl ? (
    <MediaImage
      uri={hotel.coverUrl}
      alt={`Photo of ${hotel.name}`}
      radius="none"
      className={className}
    />
  ) : (
    <PhotoPlaceholder
      scene={sceneFor(hotel.destination.name, hotel.id)}
      place={hotel.destination.name}
      className={className}
    />
  );
}
