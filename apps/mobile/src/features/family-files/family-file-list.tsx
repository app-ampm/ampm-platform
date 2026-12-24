import { useClientFileLink } from "@ampm/api-client";
import { formatShortDay, type FamilyFile } from "@ampm/core";
import { Card, Grid, Row, Stack, Text } from "@ampm/ui";

import { fileIcon } from "@/features/files/file-look";
import { FileRow } from "@/features/files/file-row";
import { FileTile } from "@/features/files/file-tile";
import { OpenFileButton } from "@/features/files/open-file-button";
import { useWindowClass } from "@/navigation/use-window-class";

import { familyFileLine } from "./family-files.format";

interface FileProps {
  readonly projectId: string;
  readonly file: FamilyFile;
}

function OpenOwnFile({ projectId, file, look }: FileProps & { readonly look: "solid" | "plain" }) {
  const link = useClientFileLink(projectId);
  return (
    <OpenFileButton file={file} link={link} look={look} testID={`family-file-${file.id}-open`} />
  );
}

/** One file on a card of its own (Portal-Files). */
function FileCard({ projectId, file }: FileProps) {
  const now = new Date();
  return (
    <Card
      tone="paper"
      className="grow justify-center rounded-3xl p-4"
      role="listitem"
      testID={`family-file-${file.id}`}
    >
      <Row gap={4}>
        <FileTile icon={fileIcon(file)} />
        <Stack gap={0} className="min-w-0 flex-1">
          <Text weight="extrabold" className="text-lg" numberOfLines={2}>
            {file.title}
          </Text>
          <Text tone="muted" className="text-md" numberOfLines={2}>
            {familyFileLine(file, now)}
          </Text>
        </Stack>
        <Text className="text-md">{formatShortDay(file.addedAt, now)}</Text>
        <OpenOwnFile projectId={projectId} file={file} look="plain" />
      </Row>
    </Card>
  );
}

export interface FamilyFileListProps {
  readonly projectId: string;
  readonly files: readonly FamilyFile[];
}

/**
 * A family's files, newest first: cards at a desk (Portal-Files), and rows on one paper card on a phone
 * (App-Documents).
 *
 *   <FamilyFileList projectId={wedding.id} files={files} />
 */
export function FamilyFileList({ projectId, files }: FamilyFileListProps) {
  const { isWide } = useWindowClass();
  if (isWide)
    return (
      <Grid columns={{ md: 1, lg: 2, xl: 3 }} gap={3.5} role="list" testID="family-files">
        {files.map((file) => (
          <FileCard key={file.id} projectId={projectId} file={file} />
        ))}
      </Grid>
    );
  const now = new Date();
  return (
    <Card tone="paper" className="py-2" role="list" testID="family-files">
      {files.map((file, index) => (
        <FileRow
          key={file.id}
          icon={fileIcon(file)}
          title={file.title}
          line={`${familyFileLine(file, now)}. ${formatShortDay(file.addedAt, now)}`}
          isFirst={index === 0}
          button={<OpenOwnFile projectId={projectId} file={file} look="solid" />}
          testID={`family-file-${file.id}`}
        />
      ))}
    </Card>
  );
}
