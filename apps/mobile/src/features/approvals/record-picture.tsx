import type { ClientApproval } from "@ampm/core";
import { Photo, PhotoPanel } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

/** What a record's picture needs, as the family and the team both read it. */
export type PicturedRecord = Pick<
  ClientApproval,
  "recordType" | "recordId" | "title" | "hotel" | "pictureUrl"
>;

export interface RecordPictureProps {
  readonly record: PicturedRecord;
  /** Size and corners: `h-16 w-16 rounded`. */
  readonly className: string;
  /** Too small for a name, or with the name under it: without a picture it shows the first letter. */
  readonly isSmall?: boolean | undefined;
}

/**
 * What is being decided, seen: the hotel's, the vendor's or the design's own picture, else a plain panel with its name.
 * A menu has none of its own, so it shows a table at dusk, and an invitation without one shows the book.
 */
export function RecordPicture({ record, className, isSmall = false }: RecordPictureProps) {
  const { recordType, pictureUrl, title } = record;
  if (recordType === "menu_version") return <Photo name="lounge" className={className} />;
  if (pictureUrl) {
    return (
      <MediaImage uri={pictureUrl} alt={`Photo of ${title}`} radius="none" className={className} />
    );
  }
  if (recordType === "invitation_version") return <Photo name="book" className={className} />;
  return <PhotoPanel name={title} isSmall={isSmall} className={className} />;
}
