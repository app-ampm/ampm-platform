import { useWeddingFileLink } from "@ampm/api-client";
import type { WeddingFileVersion } from "@ampm/core";

import { opensInBrowser } from "@/features/hotels-admin/hotel-documents.format";
import { OpenLinkButton } from "@/features/hotels-admin/open-link-button";

export interface OpenTeamFileProps {
  readonly projectId: string;
  readonly file: Pick<WeddingFileVersion, "id" | "title" | "mimeType">;
}

/**
 * Opens one copy of a wedding's file for the team, by a 15-minute link of its own: "Open" at the end of its row, and
 * beside each older copy.
 *
 *   <OpenTeamFile projectId={wedding.id} file={file} />
 */
export function OpenTeamFile({ projectId, file }: OpenTeamFileProps) {
  return (
    <OpenLinkButton
      link={useWeddingFileLink(projectId)}
      id={file.id}
      inBrowser={opensInBrowser(file.mimeType)}
      name={file.title}
      variant="link"
      testID={`file-${file.id}-open`}
    />
  );
}
