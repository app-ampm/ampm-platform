import { cn } from "@ampm/ui/styles";

import { PhotoPlaceholder } from "@/components/site";

export interface HotelPhotoProps {
  /** The signed link to the hotel's cover photo, or null for the striped placeholder. */
  readonly url: string | null;
  readonly label: string;
  /** Gold or peacock bands for the placeholder, by turn down a list. */
  readonly tone: "gold" | "peacock";
  readonly className?: string | undefined;
}

/**
 * A showcase hotel's cover: the photo AMPM marked public (a short-lived signed link from the API, D-241),
 * or the site's striped placeholder when it has none. A plain image, not Next's optimiser: the link is
 * already a sized thumbnail and expires, so there is nothing to cache.
 */
export function HotelPhoto({ url, label, tone, className }: HotelPhotoProps) {
  if (!url) return <PhotoPlaceholder tone={tone} className={className} />;
  return (
    <img
      src={url}
      alt={label}
      loading="lazy"
      className={cn("rounded-lg border border-primary/16 object-cover md:rounded-xl", className)}
    />
  );
}
