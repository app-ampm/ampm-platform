import { useState } from "react";

import { useMe, useWeddingFiles } from "@ampm/api-client";
import type { WeddingFile, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { FileChips } from "@/features/files/file-chips";

import { FileSheets, type OpenSheet } from "./file-sheets";
import { FilesBeside } from "./files-beside";
import { FilesList } from "./files-list";
import { hasRights, useFilePermissions } from "./use-file-permissions";
import { filesChips, filesIn, type FilesView } from "./wedding-files.format";

export interface WeddingFilesProps {
  readonly wedding: WeddingProjectStaffView;
}

const FilesLoading = () => (
  <Stack gap={4.5} testID="files-loading">
    <Skeleton className="h-11 w-3/5 rounded" />
    <Skeleton className="h-96 w-full rounded-md" />
  </Stack>
);

const NoFiles = ({ canAdd }: { readonly canAdd: boolean }) => (
  <EmptyState
    icon="file"
    title="No files yet"
    description={
      canAdd
        ? "Keep a floor plan, a menu or a signed contract here. The family sees none of them until you share it."
        : "What the team keeps with this wedding shows here."
    }
    testID="files-none"
  />
);

interface ShelvesProps {
  readonly projectId: string;
  readonly files: readonly WeddingFile[];
  readonly pressOf: (file: WeddingFile) => (() => void) | undefined;
}

/** The chips and what they leave of the list. */
function Shelves({ projectId, files, pressOf }: ShelvesProps) {
  const [view, setView] = useState<FilesView>("all");
  const chips = filesChips(files);
  // A shelf that has just lost its last file has no chip any more.
  const shown = chips.some((chip) => chip.view === view) ? view : "all";
  return (
    <Stack gap={6}>
      <FileChips chips={chips} view={shown} onView={setView} />
      <FilesList projectId={projectId} files={filesIn(shown, files)} pressOf={pressOf} />
      <Text tone="muted" className="text-sm">
        Each link to a file works for 15 minutes.
      </Text>
    </Stack>
  );
}

function OpenFiles({ wedding }: WeddingFilesProps) {
  const permissions = useFilePermissions(wedding);
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const { data, isError, error, refetch } = useWeddingFiles(wedding.id);
  if (!data) {
    if (!isError) return <FilesLoading />;
    return <SectionError title="Files" error={error} onRetry={() => void refetch()} />;
  }
  const { items } = data;
  const onAdd = permissions.addable.length > 0 ? () => setSheet({ kind: "add" }) : undefined;
  const pressOf = (file: WeddingFile): (() => void) | undefined =>
    file.earlier.length > 0 || hasRights(permissions.rightsOn(file))
      ? () => setSheet({ kind: "file", fileId: file.id })
      : undefined;
  return (
    <>
      <PageColumns
        look="close"
        ratio={1.8}
        main={
          items.length > 0 ? (
            <Shelves projectId={wedding.id} files={items} pressOf={pressOf} />
          ) : (
            <NoFiles canAdd={onAdd !== undefined} />
          )
        }
        side={<FilesBeside onAdd={onAdd} />}
        testID="wedding-files"
      />
      <FileSheets
        projectId={wedding.id}
        files={items}
        permissions={permissions}
        sheet={sheet}
        onSheet={setSheet}
      />
    </>
  );
}

/**
 * TW-44, every file of a wedding this person may open (AFilesTeam, D-339): those kept with the wedding itself, and those
 * of its contracts, invoices and prices, which are changed where they are. A press on one kept here says who can open it
 * and lets them share it, take it back, or put a newer version in its place.
 *
 *   <WeddingFiles wedding={wedding} />
 */
export function WeddingFiles({ wedding }: WeddingFilesProps) {
  const { canOpen } = useFilePermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (isKnown && canOpen) return <OpenFiles wedding={wedding} />;
  return isKnown ? (
    <EmptyState icon="lock" title="Files aren’t part of your role" />
  ) : (
    <FilesLoading />
  );
}
