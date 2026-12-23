import type { ClientApproval } from "@ampm/core";
import { Artwork, PhotoPlaceholder, sceneFor } from "@ampm/ui";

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
}

/**
 * What is being decided, seen: the hotel's own photo for its proposal, or a drawing until AMPM has one,
 * the one its hotel has everywhere else. An amount of the budget has the drawing of a wedding’s own things.
 */
export function RecordPicture({ record, className }: RecordPictureProps) {
  const { recordType, recordId, pictureUrl, title, hotel } = record;
  if (recordType === "budget_line") return <Artwork name="thali" className={className} />;
  return pictureUrl ? (
    <MediaImage uri={pictureUrl} alt={`Photo of ${title}`} radius="none" className={className} />
  ) : (
    <PhotoPlaceholder
      scene={sceneFor(hotel?.place, hotel?.id ?? recordId)}
      place={hotel?.place}
      className={className}
    />
  );
}
