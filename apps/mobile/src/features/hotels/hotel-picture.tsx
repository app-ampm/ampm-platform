import type { HotelDetailView } from "@ampm/core";

import { MediaImage } from "@/components/media-image";

import { HotelPhoto } from "./hotel-photo";
import { galleryImages } from "./hotels.format";

export interface HotelPictureProps {
  readonly hotel: HotelDetailView;
  /** Size and place: `absolute inset-0` behind a page's controls. */
  readonly className: string;
}

/** The hotel page's main picture: the gallery's first, else the cover, else its place's drawing. */
export function HotelPicture({ hotel, className }: HotelPictureProps) {
  const photo = galleryImages(hotel)[0];
  if (!photo) return <HotelPhoto hotel={hotel} className={className} />;
  return (
    <MediaImage
      uri={photo.webUrl}
      alt={photo.caption ?? `Photo of ${hotel.name}`}
      radius="none"
      className={className}
    />
  );
}
