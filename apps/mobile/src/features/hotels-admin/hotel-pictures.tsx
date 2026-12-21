import { useHotelMedia, useMediaDownloadUrl } from "@ampm/api-client";
import type { HotelStaffDetail, MediaAssetView } from "@ampm/core";
import { Columns, PhotoPlaceholder, sceneFor, useLayoutAt, type SceneName } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { mediaName } from "./media.format";

/** One big picture and two beside it, as the board lays them; a phone keeps the first. */
const SHARES = [2, 1, 1] as const;

const SHAPE = "h-52 overflow-hidden rounded-2xl md:h-64";

/** The drawings of the small slots, as the client's page has them beside its large one. */
const SIDE_SCENES = ["sangeet", "wedding"] as const;

interface PictureProps {
  readonly photo: MediaAssetView | undefined;
  /** The drawing while there is no photo for the slot. */
  readonly scene: SceneName;
  readonly place: string;
}

/** A photo that passed its scan, or a drawing. */
function Picture({ photo, scene, place }: PictureProps) {
  const link = useMediaDownloadUrl(photo?.id ?? "", "web", photo !== undefined);
  if (photo && link.data) {
    return (
      <MediaImage uri={link.data.url} alt={mediaName(photo)} radius="none" className={SHAPE} />
    );
  }
  return <PhotoPlaceholder scene={scene} place={place} className={SHAPE} />;
}

/**
 * The row of pictures at the top of a hotel's About page (Admin-Hotel): its first three photos, and
 * drawings in the slots it has no photo for: the place in the large one, a wedding in the small ones.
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
        <Picture
          key={slot}
          photo={photos[slot]}
          scene={SIDE_SCENES[slot - 1] ?? sceneFor(hotel.destination.name, hotel.id)}
          place={hotel.destination.name}
        />
      ))}
    </Columns>
  );
}
