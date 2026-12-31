import { useHotelMedia, useMediaDownloadUrl } from "@ampm/api-client";
import type { HotelStaffDetail, MediaAssetView } from "@ampm/core";
import { Columns, PhotoPanel, useLayoutAt } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { mediaName } from "./media.format";

/** One big picture and two beside it, as the board lays them; a phone keeps the first. */
const SHARES = [2, 1, 1] as const;

const SHAPE = "h-52 overflow-hidden rounded-2xl md:h-64";

interface PictureProps {
  readonly photo: MediaAssetView | undefined;
  /** On the first picture: the hotel's name, where it has no photograph yet. */
  readonly name?: string | undefined;
}

/** A photo that passed its scan, or a plain panel. */
function Picture({ photo, name }: PictureProps) {
  const link = useMediaDownloadUrl(photo?.id ?? "", "web", photo !== undefined);
  if (photo && link.data) {
    return (
      <MediaImage uri={link.data.url} alt={mediaName(photo)} radius="none" className={SHAPE} />
    );
  }
  return <PhotoPanel name={name} className={SHAPE} />;
}

/**
 * The row of pictures at the top of a hotel's About page (Admin-Hotel): its first three photos, and
 * plain panels in the slots it has no photo for, with its name on the large one.
 *
 *   <HotelPictures hotel={hotel} />
 */
export function HotelPictures({ hotel }: { readonly hotel: HotelStaffDetail }) {
  const media = useHotelMedia(hotel.id);
  const isWide = useLayoutAt("md");
  const photos = (media.data?.items ?? []).filter(
    ({ kind, scanStatus }) => kind === "image" && scanStatus === "clean",
  );
  const shares = isWide ? SHARES : SHARES.slice(0, 1);
  return (
    <Columns ratios={shares} at="md" gap={2.5} testID="hotel-pictures">
      {shares.map((_, slot) => (
        <Picture key={slot} photo={photos[slot]} name={slot === 0 ? hotel.name : undefined} />
      ))}
    </Columns>
  );
}
