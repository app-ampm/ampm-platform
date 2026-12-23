import { PhotoPlaceholder } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { designScene, type DesignLook } from "./design-look";

export interface DesignCoverProps {
  readonly design: DesignLook;
  /** Its first picture; null shows a drawing instead. */
  readonly url: string | null | undefined;
  /** Size and corners: `h-48 w-full`. */
  readonly className: string;
}

/**
 * A design seen: its first picture, or the drawing of what it is for until it has one.
 *
 *   <DesignCover design={design} url={design.current?.cover?.thumbnailUrl} className="h-48 w-full" />
 */
export function DesignCover({ design, url, className }: DesignCoverProps) {
  return url ? (
    <MediaImage uri={url} alt={design.title} radius="none" className={className} />
  ) : (
    <PhotoPlaceholder scene={designScene(design)} className={className} />
  );
}
