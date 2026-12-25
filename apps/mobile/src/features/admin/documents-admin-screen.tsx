import { use, useMemo, useState, type ReactNode } from "react";

import { useGoToSignIn } from "@/navigation/sign-in";
import { TeamLookContext } from "@/navigation/team-look";
import { useDocumentsAdmin, type DocumentsAdminFilters as Filters } from "@ampm/api-client";
import type { DocumentAdminView } from "@ampm/core";
import { EmptyState, LoadMore, QueryErrorState, Screen, Stack } from "@ampm/ui";

import { DocumentLinksSheet } from "./document-links-sheet";
import {
  DocumentPicks,
  DocumentsAdminFilters,
  NO_DOCUMENT_FILTERS,
  type DocumentFilterValues,
} from "./documents-admin-filters";
import { DocumentsTable } from "./documents-table";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";

function queryOf(values: DocumentFilterValues, words: string): Filters {
  return {
    ...(words.length > 0 ? { q: words } : {}),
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
  if (documents.isPending) return <RowsLoading testID="documents-loading" />;
  if (documents.isError) {
    return (
      <QueryErrorState error={documents.error} onRetry={documents.refetch} onSignIn={goToSignIn} />
    );
  }
  if (documents.items.length === 0) {
    return isFiltered ? (
      <EmptyState
        reason="noMatch"
        title="No files like that"
        description="Try another name, or choose fewer things."
      />
    ) : (
      <EmptyState title="No files yet" description="Every file you add anywhere shows here." />
    );
  }
  return (
    <Stack gap={3}>
      <DocumentsTable documents={documents.items} onOpen={onOpen} />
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
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * Every file AMPM keeps (Admin-Files, TW-44, D-238), Super Admin only: the latest version of each, newest
 * first. A file opens the links made to it, and one still open can be closed. Everyone else opens a file
 * from the record it belongs to.
 *
 *   <DocumentsAdminScreen tabBar={<AppTabBar />} />
 */
export function DocumentsAdminScreen({ tabBar }: DocumentsAdminScreenProps) {
  const isNewLook = use(TeamLookContext) !== null;
  const [values, setValues] = useState<DocumentFilterValues>(NO_DOCUMENT_FILTERS);
  const [words, setWords] = useState("");
  const filters = useMemo(() => queryOf(values, words), [values, words]);
  const documents = useDocumentsAdmin(filters);
  const [selected, setSelected] = useState<DocumentAdminView | null>(null);
  const header = (
    <SettingsHeader
      title="Files"
      newTitle="All files"
      subtitle="Every file AMPM keeps. A link to one works for 15 minutes."
      search={{ label: "Name of a file", words, onSearch: setWords, testID: "documents-search" }}
      picks={<DocumentPicks value={values} onChange={setValues} />}
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <Stack gap={4.5}>
        {isNewLook ? null : <DocumentsAdminFilters value={values} onChange={setValues} />}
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
