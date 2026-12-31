import { View } from "react-native";

import type { DocumentAdminView } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";

import {
  documentOwnerLabel,
  documentSummary,
  documentTypeLabel,
  fileFacts,
  openLinksLabel,
  visibilityLabel,
} from "./documents-admin.format";
import { whenLabel } from "./when.format";

function FileCell({ document }: { readonly document: DocumentAdminView }) {
  return (
    <View className="min-w-0" testID={`document-row-${document.id}`}>
      <Text weight="semibold" tone="primary" numberOfLines={2} className="text-md">
        {document.title}
      </Text>
      <Text tone="muted" className="text-sm" numberOfLines={2}>
        {`${documentTypeLabel(document.documentType)}. ${fileFacts(document)}`}
      </Text>
    </View>
  );
}

const columnsAt = (now: Date): DataTableColumn<DocumentAdminView>[] => [
  {
    key: "title",
    header: "File",
    width: 220,
    grow: true,
    render: (document) => <FileCell document={document} />,
  },
  {
    key: "owner",
    header: "Belongs to",
    width: 150,
    render: ({ ownerType }) => <Text className="text-md">{documentOwnerLabel(ownerType)}</Text>,
  },
  {
    key: "added",
    header: "Added",
    width: 140,
    render: ({ createdAt }) => (
      <Text className="text-md tabular-nums">{whenLabel(createdAt, now)}</Text>
    ),
  },
  {
    key: "visibility",
    header: "Who can open it",
    width: 140,
    render: ({ visibility }) => <Text className="text-md">{visibilityLabel(visibility)}</Text>,
  },
  {
    key: "links",
    header: "Links",
    width: 115,
    render: ({ activeLinks }) => (
      <Text tone={activeLinks > 0 ? "primary" : "muted"} className="text-md">
        {openLinksLabel(activeLinks)}
      </Text>
    ),
  },
];

export interface DocumentsTableProps {
  readonly documents: readonly DocumentAdminView[];
  readonly onOpen: (document: DocumentAdminView) => void;
}

/**
 * Every file AMPM keeps, newest first, after the history (AHistory): what it is, what it belongs to, when it was added,
 * who can open it and how many of its links are open. A row opens the file's links. Five columns have no room beside
 * the menu before 1024, so until then each file is a block.
 *
 *   <DocumentsTable documents={documents.items} onOpen={setSelected} />
 */
export function DocumentsTable({ documents, onOpen }: DocumentsTableProps) {
  return (
    <TablePanel stackBelow="lg" testID="documents-table">
      <DataTable
        columns={columnsAt(new Date())}
        rows={documents}
        keyExtractor={(document) => document.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={documentSummary}
        stackBelow="lg"
      />
    </TablePanel>
  );
}
