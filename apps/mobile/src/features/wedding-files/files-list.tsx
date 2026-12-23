import { View } from "react-native";

import type { WeddingFile } from "@ampm/core";
import {
  Card,
  DataTable,
  Row,
  StatusChip,
  Text,
  useLayoutAt,
  type DataTableColumn,
} from "@ampm/ui";

import { FileRow } from "@/features/files/file-row";
import { FileTile } from "@/features/files/file-tile";
import { TableCard } from "@/features/hotels-admin/table-card";

import { OpenTeamFile } from "./open-team-file";
import { addedLine, fileLine, fileSpoken, teamFileIcon, whoChip } from "./wedding-files.format";

export interface FilesListProps {
  readonly projectId: string;
  readonly files: readonly WeddingFile[];
  /** What a press on a file does; nothing for one there is nothing to do with but open. */
  readonly pressOf: (file: WeddingFile) => (() => void) | undefined;
}

function NameCell({ file }: { readonly file: WeddingFile }) {
  return (
    <Row gap={3.5} className="min-w-0">
      <FileTile icon={teamFileIcon(file)} />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={2}>
          {file.title}
        </Text>
        <Text tone="muted" className="text-md" numberOfLines={2}>
          {fileLine(file)}
        </Text>
      </View>
    </Row>
  );
}

/** 620 in all, inside the card at 768 beside the folded menu. */
const columnsFor = (projectId: string, now: Date): DataTableColumn<WeddingFile>[] => [
  {
    key: "file",
    header: "File",
    width: 230,
    grow: true,
    render: (file) => <NameCell file={file} />,
  },
  {
    key: "added",
    header: "Added",
    width: 130,
    render: (file) => <Text>{addedLine(file, now)}</Text>,
  },
  {
    key: "who",
    header: "Who can open it",
    width: 150,
    render: (file) => <StatusChip {...whoChip(file)} size="sm" wraps />,
  },
  {
    key: "open",
    header: "",
    width: 110,
    holdsControl: () => true,
    render: (file) => <OpenTeamFile projectId={projectId} file={file} look="word" />,
  },
];

function FilesTable({ projectId, files, pressOf }: FilesListProps) {
  const now = new Date();
  return (
    <TableCard testID="files-table">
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
    </TableCard>
  );
}

/** A phone's rows on one paper card (App-Documents), each with its round button. */
function FileRows({ projectId, files, pressOf }: FilesListProps) {
  const now = new Date();
  return (
    <Card tone="paper" className="py-2" accessibilityRole="list" testID="files-rows">
      {files.map((file, index) => (
        <FileRow
          key={file.id}
          icon={teamFileIcon(file)}
          title={file.title}
          line={fileLine(file)}
          added={addedLine(file, now)}
          footer={<StatusChip {...whoChip(file)} size="sm" />}
          isFirst={index === 0}
          onPress={pressOf(file)}
          spoken={fileSpoken(file, now)}
          button={<OpenTeamFile projectId={projectId} file={file} look="round" />}
          testID={`file-${file.id}`}
        />
      ))}
    </Card>
  );
}

/**
 * A wedding's files, newest first (Admin-Files): what each is, when it was added and by whom, who can open it, and the
 * way to open it; a table from 768, and rows on a phone.
 *
 *   <FilesList projectId={wedding.id} files={files} pressOf={(file) => () => open(file)} />
 */
export function FilesList(props: FilesListProps) {
  const isTable = useLayoutAt("md");
  return isTable ? <FilesTable {...props} /> : <FileRows {...props} />;
}
