import { cn, type SceneName } from "@ampm/ui/styles";

import { PhotoPlaceholder } from "@/components/site";

export interface HotelPhotoProps {
  /** The signed link to the hotel's cover photo, or null for the drawing of its place. */
  readonly url: string | null;
  readonly label: string;
  readonly scene: SceneName;
  readonly className?: string | undefined;
}

/**
 * A showcase hotel's cover: the photo AMPM marked public (a short-lived signed link from the API, D-241),
 * or the drawing of its place when it has none. A plain image, not Next's optimiser: the link is
 * already a sized thumbnail and expires, so there is nothing to cache. Its size is a photo's usual shape at the
 * thumbnail's edge: the page keeps the room before it arrives.
 */
export function HotelPhoto({ url, label, scene, className }: HotelPhotoProps) {
  if (!url) return <PhotoPlaceholder scene={scene} className={className} />;
  return (
    <img
      src={url}
      alt={label}
      width={400}
      height={267}
      loading="lazy"
      decoding="async"
      className={cn("object-cover", className)}
    />
  );
}
