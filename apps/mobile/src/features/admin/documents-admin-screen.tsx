import { useMemo, useState, type ReactNode } from "react";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useDocumentsAdmin, type DocumentsAdminFilters as Filters } from "@ampm/api-client";
import type { DocumentAdminView } from "@ampm/core";
import {
  Card,
  DataTable,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  useDebouncedValue,
  type DataTableColumn,
} from "@ampm/ui";

import { AdminSectionNav } from "./admin-section-nav";
import { DocumentLinksSheet } from "./document-links-sheet";
import {
  DocumentsAdminFilters,
  NO_DOCUMENT_FILTERS,
  type DocumentFilterValues,
} from "./documents-admin-filters";
import {
  documentOwnerLabel,
  documentSummary,
  documentTypeLabel,
  fileFacts,
  formatMoment,
  openLinksLabel,
  visibilityLabel,
  visibilityTone,
} from "./documents-admin.format";

const COLUMNS: DataTableColumn<DocumentAdminView>[] = [
  {
    key: "title",
    header: "File",
    width: 220,
    grow: true,
    render: (document) => (
      <Stack gap={0}>
        <Text variant="bodySmall" tone="primary" numberOfLines={1}>
          {document.title}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {`${documentTypeLabel(document.documentType)} · ${fileFacts(document)}`}
        </Text>
      </Stack>
    ),
  },
  {
    key: "owner",
    header: "Belongs to",
    width: 150,
    render: (document) => <Text variant="bodySmall">{documentOwnerLabel(document.ownerType)}</Text>,
  },
  {
    key: "visibility",
    header: "Visibility",
    width: 110,
    render: (document) => (
      <StatusChip
        label={visibilityLabel(document.visibility)}
        tone={visibilityTone(document.visibility)}
        size="sm"
      />
    ),
  },
  {
    key: "links",
    header: "Links",
    width: 120,
    render: (document) => <Text variant="bodySmall">{openLinksLabel(document.activeLinks)}</Text>,
  },
  {
    key: "added",
    header: "Added",
    width: 160,
    render: (document) => <Text variant="data">{formatMoment(document.createdAt)}</Text>,
  },
];

function queryOf(values: DocumentFilterValues, search: string): Filters {
  const q = search.trim();
  return {
    ...(q.length > 0 ? { q } : {}),
    ...(values.owner === "all" ? {} : { ownerType: values.owner }),
    ...(values.type === "all" ? {} : { documentType: values.type }),
    ...(values.visibility === "all" ? {} : { visibility: values.visibility }),
  };
}

interface BodyProps {
  readonly documents: ReturnType<typeof useDocumentsAdmin>;
  readonly isFiltered: boolean;
  readonly onOpen: (document: DocumentAdminView) => void;
}

function DocumentsBody({ documents, isFiltered, onOpen }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (documents.isPending) return <Skeleton className="h-40 w-full" testID="documents-loading" />;
  if (documents.isError) {
    return (
      <QueryErrorState error={documents.error} onRetry={documents.refetch} onSignIn={goToSignIn} />
    );
  }
  if (documents.items.length === 0) {
    return isFiltered ? (
      <EmptyState icon="search" title="No files match" description="Try another title or filter." />
    ) : (
      <EmptyState
        icon="file"
        title="No files yet"
        description="Files added to any record appear here."
      />
    );
  }
  return (
    <Stack gap={3}>
      <Card padding="sm" testID="documents-table">
        <DataTable
          columns={COLUMNS}
          rows={documents.items}
          keyExtractor={(document) => document.id}
          onRowPress={onOpen}
          rowAccessibilityLabel={documentSummary}
        />
      </Card>
      <LoadMore
        hasMore={documents.hasMore}
        loading={documents.isLoadingMore}
        failed={documents.loadMoreError}
        onLoadMore={documents.loadMore}
        testID="documents-load-more"
      />
    </Stack>
  );
}

export interface DocumentsAdminScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * TW-44 documents (D-238), Super Admin only: the latest version of every file across the records that
 * own them, newest first; tap a file for its access links and revoke one still open. Files still open
 * from their own records for every other role.
 *
 *   <DocumentsAdminScreen tabBar={<AppTabBar />} />
 */
export function DocumentsAdminScreen({ tabBar }: DocumentsAdminScreenProps) {
  const [values, setValues] = useState<DocumentFilterValues>(NO_DOCUMENT_FILTERS);
  const search = useDebouncedValue(values.search);
  const filters = useMemo(() => queryOf(values, search), [values, search]);
  const documents = useDocumentsAdmin(filters);
  const [selected, setSelected] = useState<DocumentAdminView | null>(null);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          eyebrow="Admin console"
          title="Documents"
          actions={<AdminSectionNav current="documents" />}
        />
      }
    >
      <Stack gap={3}>
        <DocumentsAdminFilters value={values} onChange={setValues} />
        <DocumentsBody
          documents={documents}
          isFiltered={Object.keys(filters).length > 0}
          onOpen={setSelected}
        />
      </Stack>
      <DocumentLinksSheet document={selected} onClose={() => setSelected(null)} />
    </Screen>
  );
}
