import type { DesignListItem } from "@ampm/core";
import { PhotoPlaceholder } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { designScene } from "./designs.format";

export interface DesignCoverProps {
  readonly design: Pick<DesignListItem, "title" | "category" | "function">;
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
