import { PhotoPanel } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import type { DesignLook } from "./design-look";

export interface DesignCoverProps {
  readonly design: DesignLook;
  /** Its first picture; null shows its title on a panel. */
  readonly url: string | null | undefined;
  /** Size and corners: `h-48 w-full`. */
  readonly className: string;
  /** Too small for its title: without a picture it shows the first letter. */
  readonly isSmall?: boolean | undefined;
}

/**
 * A design seen: its first picture, or its title on a plain panel until it has one.
 *
 *   <DesignCover design={design} url={design.current?.cover?.thumbnailUrl} className="h-48 w-full" />
 */
export function DesignCover({ design, url, className, isSmall = false }: DesignCoverProps) {
  return url ? (
    <MediaImage uri={url} alt={design.title} radius="none" className={className} />
  ) : (
    <PhotoPanel name={design.title} isSmall={isSmall} className={className} />
  );
}
