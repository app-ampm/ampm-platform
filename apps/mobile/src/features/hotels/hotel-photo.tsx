import type { HotelView } from "@ampm/core";
import { PhotoPanel } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

/** What a hotel's picture needs: a card, a saved entry's hotel and the detail all carry it. */
export type PicturedHotel = Pick<HotelView, "id" | "name" | "destination" | "coverUrl">;

export interface HotelPhotoProps {
  readonly hotel: PicturedHotel;
  /** Size and corners: `h-13 w-16 rounded`. */
  readonly className: string;
  /** Too small for its name: without a photo it shows the first letter. */
  readonly isSmall?: boolean | undefined;
}

/** A hotel's cover when it has a photo AMPM may show, else a plain panel with its name: never another place's picture. */
export function HotelPhoto({ hotel, className, isSmall = false }: HotelPhotoProps) {
  return hotel.coverUrl ? (
    <MediaImage
      uri={hotel.coverUrl}
      alt={`Photo of ${hotel.name}`}
      radius="none"
      className={className}
    />
  ) : (
    <PhotoPanel name={hotel.name} isSmall={isSmall} className={className} />
  );
}
