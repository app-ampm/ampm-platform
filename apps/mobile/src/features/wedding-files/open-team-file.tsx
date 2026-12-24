import { useWeddingFileLink } from "@ampm/api-client";
import type { WeddingFileVersion } from "@ampm/core";

import { OpenFileButton } from "@/features/files/open-file-button";
import { opensInBrowser } from "@/features/hotels-admin/hotel-documents.format";
import { OpenLinkButton } from "@/features/hotels-admin/open-link-button";

export interface OpenTeamFileProps {
  readonly projectId: string;
  readonly file: Pick<WeddingFileVersion, "id" | "title" | "mimeType">;
  /** `round` at the end of a phone's row, `word` in a table and beside an older copy. */
  readonly look: "round" | "word";
}

/**
 * Opens one copy of a wedding's file for the team, by a 15-minute link of its own.
 *
 *   <OpenTeamFile projectId={wedding.id} file={file} look="word" />
 */
export function OpenTeamFile({ projectId, file, look }: OpenTeamFileProps) {
  const link = useWeddingFileLink(projectId);
  const testID = `file-${file.id}-open`;
  if (look === "round") return <OpenFileButton file={file} link={link} testID={testID} />;
  return (
    <OpenLinkButton
      link={link}
      id={file.id}
      inBrowser={opensInBrowser(file.mimeType)}
      name={file.title}
      variant="ghost"
      testID={testID}
    />
  );
}
