import { useHotelDocumentLink } from "@ampm/api-client";

import { opensInBrowser } from "./hotel-documents.format";
import { OpenLinkButton } from "./open-link-button";

export interface OpenDocumentButtonProps {
  readonly hotelId: string;
  /** The version to open: a document's own id opens its latest version, an earlier version's id that one. */
  readonly versionId: string;
  /** The version's detected type: a PDF or an image opens, an Office file downloads. */
  readonly mimeType: string;
  /** What it opens, for a screen reader: "Banquet menu", "version 1 of Banquet menu". */
  readonly name: string;
  readonly variant?: "secondary" | "ghost" | "link" | undefined;
  readonly testID?: string | undefined;
}

/**
 * Open one version of a hotel document (D-187 §6): mint a 15-minute link and open it in a new tab. Every
 * press mints its own link, since each is a recorded access, and each button holds its own mint, so only
 * the pressed one shows it is busy.
 *
 *   <OpenDocumentButton hotelId={hotelId} versionId={document.id} mimeType={document.mimeType} name={document.title} />
 */
export function OpenDocumentButton({
  hotelId,
  versionId,
  mimeType,
  ...rest
}: OpenDocumentButtonProps) {
  const link = useHotelDocumentLink(hotelId);
  return (
    <OpenLinkButton link={link} id={versionId} inBrowser={opensInBrowser(mimeType)} {...rest} />
  );
}
