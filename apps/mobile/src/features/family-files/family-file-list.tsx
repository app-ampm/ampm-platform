import { useClientFileLink } from "@ampm/api-client";
import { formatNearDay, type FamilyFile } from "@ampm/core";
import { Icon, ListItem, Row, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { opensInBrowser } from "@/features/hotels-admin/hotel-documents.format";
import { useOpenLink } from "@/features/hotels-admin/use-open-link";

import { familyFileLine } from "./family-files.format";

interface FileRowProps {
  readonly projectId: string;
  readonly file: FamilyFile;
}

/**
 * One file (AFiles): what it is and the day it came. A press opens a PDF or a picture and downloads anything else, by a
 * 15-minute link made for that press.
 */
function FileRow({ projectId, file }: FileRowProps) {
  const now = new Date();
  // Its own, so that only the row that was pressed says it is opening.
  const link = useClientFileLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(file.id, callbacks));
  const isShown = opensInBrowser(file.mimeType);
  const line = familyFileLine(file, now);
  const day = formatNearDay(file.addedAt, now);
  return (
    <ListItem
      tone="plain"
      title={file.title}
      titleLines={2}
      subtitle={line}
      trailing={
        <Row gap={4} align="center">
          <Text className="text-sm">{link.isPending ? "Opening…" : day}</Text>
          <Icon name={isShown ? "arrow-right" : "download"} size="sm" tone="accent" />
        </Row>
      }
      onPress={open}
      accessibilityLabel={`${isShown ? "Open" : "Download"} ${file.title}. ${line}, ${day}`}
      accessibilityState={{ busy: link.isPending }}
      testID={`family-file-${file.id}`}
    />
  );
}

export interface FamilyFileListProps {
  readonly projectId: string;
  readonly files: readonly FamilyFile[];
}

/**
 * A family's files, newest first, a ruled row each (AFiles).
 *
 *   <FamilyFileList projectId={wedding.id} files={files} />
 */
export const FamilyFileList = ({ projectId, files }: FamilyFileListProps) => (
  <RowList>
    {files.map((file) => (
      <FileRow key={file.id} projectId={projectId} file={file} />
    ))}
  </RowList>
);
