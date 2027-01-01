import type { HotelDetailView } from "@ampm/core";
import { useBreakpoint } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { middleCopy } from "@/components/middle-copy";

import { HotelPhoto } from "./hotel-photo";
import { galleryImages } from "./hotels.format";

export interface HotelPictureProps {
  readonly hotel: HotelDetailView;
  /** Size and place: `absolute inset-0` behind a page's controls. */
  readonly className: string;
}

/**
 * The hotel page's main picture: the gallery's first, else the cover, else a plain panel with its name. A phone, whose screen is
 * narrower than the large copy, gets the middle one.
 */
export function HotelPicture({ hotel, className }: HotelPictureProps) {
  const photo = galleryImages(hotel)[0];
  const isWide = useBreakpoint().atLeast("md");
  if (!photo) return <HotelPhoto hotel={hotel} className={className} />;
  return (
    <MediaImage
      uri={isWide ? photo.webUrl : middleCopy(photo)}
      alt={photo.caption ?? `Photo of ${hotel.name}`}
      radius="none"
      className={className}
    />
  );
}
