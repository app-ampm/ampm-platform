import type { ClientApproval } from "@ampm/core";
import { Artwork, PhotoPlaceholder, sceneFor } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { vendorScene } from "@/features/vendors/vendors.format";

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
 * the one its hotel has everywhere else, the cards of an invitation, or the one for what a vendor does. An amount of the
 * budget, and a menu, have the thali: a wedding’s own things.
 */
export function RecordPicture({ record, className }: RecordPictureProps) {
  const { recordType, recordId, pictureUrl, title, hotel } = record;
  if (recordType === "budget_line" || recordType === "menu_version") {
    return <Artwork name="thali" className={className} />;
  }
  if (pictureUrl) {
    return (
      <MediaImage uri={pictureUrl} alt={`Photo of ${title}`} radius="none" className={className} />
    );
  }
  if (recordType === "vendor_proposal") {
    return <PhotoPlaceholder scene={vendorScene(title)} className={className} />;
  }
  if (recordType === "design_version") {
    return <PhotoPlaceholder scene="wedding" className={className} />;
  }
  if (recordType === "invitation_version") {
    return <PhotoPlaceholder scene="invite" className={className} />;
  }
  return (
    <PhotoPlaceholder
      scene={sceneFor(hotel?.place, hotel?.id ?? recordId)}
      place={hotel?.place}
      className={className}
    />
  );
}
