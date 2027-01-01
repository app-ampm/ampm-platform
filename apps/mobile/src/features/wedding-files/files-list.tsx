import type { WeddingFile } from "@ampm/core";
import { DataTable, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";
import { kindAndSize } from "@/features/files/file-look";

import { OpenTeamFile } from "./open-team-file";
import { aboutLine, fileSpoken, whatItIs } from "./wedding-files.format";
import { WhoSeesMark } from "./who-sees-mark";

export interface FilesListProps {
  readonly projectId: string;
  readonly files: readonly WeddingFile[];
  /** What a press on a file does; nothing for one there is nothing to do with but open. */
  readonly pressOf: (file: WeddingFile) => (() => void) | undefined;
}

/** What a cell says, and under it what goes with that. */
interface TwoLinesProps {
  readonly first: string;
  readonly second: string;
  readonly isName?: boolean | undefined;
  readonly testID?: string | undefined;
}

const TwoLines = ({ first, second, isName = false, testID }: TwoLinesProps) => (
  <Stack gap={0} testID={testID}>
    <Text
      weight={isName ? "semibold" : "normal"}
      tone={isName ? "primary" : "body"}
      numberOfLines={2}
      className="text-md"
    >
      {first}
    </Text>
    <Text tone="muted" className="text-sm">
      {second}
    </Text>
  </Stack>
);

const columnsFor = (projectId: string, now: Date): DataTableColumn<WeddingFile>[] => [
  {
    key: "file",
    header: "File",
    width: 180,
    grow: true,
    render: (file) => (
      <TwoLines
        isName
        first={file.title}
        second={aboutLine(file, now)}
        testID={`file-${file.id}`}
      />
    ),
  },
  {
    key: "kind",
    header: "Kind",
    width: 150,
    minWidth: 143,
    render: (file) => <TwoLines first={whatItIs(file)} second={kindAndSize(file)} />,
  },
  {
    key: "who",
    header: "Who sees it",
    width: 180,
    minWidth: 140,
    render: (file) => <WhoSeesMark file={file} />,
  },
  {
    key: "open",
    header: "",
    width: 72,
    holdsControl: () => true,
    render: (file) => <OpenTeamFile projectId={projectId} file={file} />,
  },
];

/**
 * A wedding's files, newest first (AFilesTeam): each with what it is about and who added it when, its kind, who sees it,
 * and the way to open it. A press on one kept with the wedding opens what can be done with it.
 *
 *   <FilesList projectId={wedding.id} files={files} pressOf={(file) => () => open(file)} />
 */
export function FilesList({ projectId, files, pressOf }: FilesListProps) {
  const now = new Date();
  return (
    <TablePanel testID="files-table">
      <DataTable
        columns={columnsFor(projectId, now)}
        rows={files}
        keyExtractor={({ id }) => id}
        rowLink={(file) => {
          const onPress = pressOf(file);
          return onPress && { onPress };
        }}
        rowAccessibilityLabel={(file) => fileSpoken(file, now)}
      />
    </TablePanel>
  );
}
