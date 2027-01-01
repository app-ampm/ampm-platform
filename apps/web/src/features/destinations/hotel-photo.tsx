import { cn } from "@ampm/ui/styles";

export interface HotelPhotoProps {
  /** The signed link to the hotel's cover photo, or null: a plain panel then. */
  readonly url: string | null;
  readonly label: string;
  readonly className?: string | undefined;
}

/**
 * A showcase hotel's cover: the photo AMPM marked public (a short-lived signed link from the API, D-241),
 * or a plain panel when it has none, never a sample of another building. A plain image, not Next's optimiser: the link is
 * already a sized thumbnail and expires, so there is nothing to cache. Its size is a photo's usual shape at the
 * thumbnail's edge: the page keeps the room before it arrives.
 */
export function HotelPhoto({ url, label, className }: HotelPhotoProps) {
  if (!url) return <span aria-hidden className={cn("block bg-surface-inset", className)} />;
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
