import { View } from "react-native";

import type { DocumentAdminView } from "@ampm/core";
import {
  DataTable,
  Icon,
  Row,
  StatusChip,
  Text,
  useLayoutAt,
  type DataTableColumn,
} from "@ampm/ui";

import {
  documentOwnerLabel,
  documentSummary,
  documentTypeLabel,
  fileFacts,
  openLinksLabel,
  visibilityLabel,
  visibilityTone,
} from "./documents-admin.format";
import { TableCard } from "./table-card";
import { whenLabel } from "./when.format";

interface FileCellProps {
  readonly document: DocumentAdminView;
  /** The icon tile beside the name, where the column has room for it. */
  readonly hasTile: boolean;
}

function FileCell({ document, hasTile }: FileCellProps) {
  return (
    <Row gap={3.5} className="min-w-0">
      {hasTile ? (
        <View className="h-11.5 w-11.5 shrink-0 items-center justify-center rounded bg-surface-inset">
          <Icon name="file" size="md" className="text-primary" />
        </View>
      ) : null}
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={2}>
          {document.title}
        </Text>
        <Text tone="muted" className="text-md" numberOfLines={2}>
          {`${documentTypeLabel(document.documentType)}. ${fileFacts(document)}`}
        </Text>
      </View>
    </Row>
  );
}

// The widths add up to 600, inside the card at 768 beside the folded menu.
function columnsAt(now: Date, isDesktop: boolean): DataTableColumn<DocumentAdminView>[] {
  return [
    {
      key: "title",
      header: "File",
      width: isDesktop ? 280 : 180,
      grow: true,
      render: (document) => <FileCell document={document} hasTile={isDesktop} />,
    },
    {
      key: "owner",
      header: "Belongs to",
      width: isDesktop ? 150 : 110,
      render: (document) => <Text>{documentOwnerLabel(document.ownerType)}</Text>,
    },
    {
      key: "added",
      header: "Added",
      width: isDesktop ? 160 : 100,
      render: (document) => <Text>{whenLabel(document.createdAt, now)}</Text>,
    },
    {
      key: "visibility",
      header: "Who can open it",
      width: 140,
      render: (document) => (
        <StatusChip
          label={visibilityLabel(document.visibility)}
          tone={visibilityTone(document.visibility)}
          icon={null}
          size="sm"
        />
      ),
    },
    {
      key: "links",
      header: "Links",
      width: isDesktop ? 110 : 70,
      render: (document) => <Text>{openLinksLabel(document.activeLinks)}</Text>,
    },
  ];
}

export interface DocumentsTableProps {
  readonly documents: readonly DocumentAdminView[];
  readonly onOpen: (document: DocumentAdminView) => void;
}

/**
 * Every file AMPM keeps, newest first (Admin-Files): what it is, what it belongs to, when it was added,
 * who can open it and how many of its links are open. A row opens the file's links.
 *
 *   <DocumentsTable documents={documents.items} onOpen={setSelected} />
 */
export function DocumentsTable({ documents, onOpen }: DocumentsTableProps) {
  const isDesktop = useLayoutAt("lg");
  return (
    <TableCard testID="documents-table">
      <DataTable
        columns={columnsAt(new Date(), isDesktop)}
        rows={documents}
        keyExtractor={(document) => document.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={documentSummary}
      />
    </TableCard>
  );
}
