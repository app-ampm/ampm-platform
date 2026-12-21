import type { HotelView } from "@ampm/core";
import { ArchImage, PhotoPlaceholder, sceneFor, type ArchImageProps } from "@ampm/ui";
import { useMediaUrl } from "@ampm/api-client";

import { MediaImage } from "@/components/media-image";

/** What a hotel's picture needs: a card, a saved entry's hotel and the detail all carry it. */
export type PicturedHotel = Pick<HotelView, "id" | "name" | "destination" | "coverUrl">;

export interface HotelPhotoProps {
  readonly hotel: PicturedHotel;
  /** Size and corners: `h-13 w-16 rounded`. */
  readonly className: string;
}

/** A hotel's cover when it has a photo AMPM may show, else its place's drawing. */
export function HotelPhoto({ hotel, className }: HotelPhotoProps) {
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

export interface HotelArchProps extends Omit<ArchImageProps, "scene" | "source" | "alt" | "place"> {
  readonly hotel: PicturedHotel;
}

/**
 * The same picture inside the arch: the client's own hotels on their home and side by side.
 *
 *   <HotelArch hotel={hotel} width={112} height={118} edge="gold" />
 */
export function HotelArch({ hotel, ...arch }: HotelArchProps) {
  const resolveMediaUrl = useMediaUrl();
  const cover = resolveMediaUrl(hotel.coverUrl);
  return (
    <ArchImage
      scene={sceneFor(hotel.destination.name, hotel.id)}
      place={hotel.destination.name}
      {...(cover ? { source: { uri: cover }, alt: `Photo of ${hotel.name}` } : {})}
      {...arch}
    />
  );
}
