import { useState } from "react";

import { useAddClientFile, useClientFiles } from "@ampm/api-client";
import { FAMILY_FILE_TYPES, type FamilyFile } from "@ampm/core";
import { Button, EmptyState, Row, Skeleton, Stack } from "@ampm/ui";

import { FileChips } from "@/features/files/file-chips";
import { NeedsSignal } from "@/features/day-phone/needs-signal";
import { LinkNote } from "@/features/files/link-note";
import { SendFileSheet } from "@/features/files/send-file-sheet";
import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";

import { FamilyFileList } from "./family-file-list";
import { familyFilesChips, familyFilesIn, type FamilyFilesView } from "./family-files.format";
import { ProgrammeFiles } from "./programme-files";
import { useCanAddFile } from "./use-can-add-file";

const FilesLoading = () => (
  <Stack gap={3.5} testID="family-files-loading" accessible accessibilityLabel="Loading your files">
    <Skeleton className="h-24 w-full rounded-3xl" />
    <Skeleton className="h-24 w-full rounded-3xl" />
  </Stack>
);

interface OwnFilesProps {
  readonly projectId: string;
  readonly files: readonly FamilyFile[];
}

/** The chips and what they leave of the list, or what will be there one day. */
function OwnFiles({ projectId, files }: OwnFilesProps) {
  const [view, setView] = useState<FamilyFilesView>("all");
  if (files.length === 0)
    return (
      <EmptyState
        title="Your files show here once there are some"
        description="Contracts, invoices, menus and plans, each ready to open or to keep."
        testID="family-files-none"
      />
    );
  const chips = familyFilesChips(files);
  // A shelf that has just lost its last file has no chip any more.
  const shown = chips.some((chip) => chip.view === view) ? view : "all";
  return (
    <>
      <FileChips chips={chips} view={shown} onView={setView} />
      <FamilyFileList projectId={projectId} files={familyFilesIn(shown, files)} />
      <LinkNote>
        Each link works for 15 minutes, so a forwarded message can’t open them later.
      </LinkNote>
    </>
  );
}

/** The way to send AMPM something of their own. */
function AddFile({ projectId }: { readonly projectId: string }) {
  const [isOpen, setOpen] = useState(false);
  const add = useAddClientFile(projectId);
  if (!useCanAddFile(projectId)) return null;
  return (
    <>
      <Row>
        <Button variant="secondary" icon="upload" onPress={() => setOpen(true)} testID="file-add">
          Send AMPM a file
        </Button>
      </Row>
      <SendFileSheet
        title="Send AMPM a file"
        submitLabel="Send it"
        note="Please keep passports and other identity papers out of here. AMPM will ask for those when they’re needed."
        types={FAMILY_FILE_TYPES}
        follows={null}
        send={add}
        said={(title) => `AMPM has ${title}`}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/**
 * The files of a family's own wedding (CP-38, Portal-Files, App-Documents, D-339): what AMPM shared, the papers of what
 * they were sent, and what they sent themselves; then their programme to print, or to have in a calendar.
 *
 *   <FamilyFiles projectId={wedding.id} />
 */
export function FamilyFiles({ projectId }: { readonly projectId: string }) {
  const files = useClientFiles(projectId);
  if (!files.data)
    return files.isError ? (
      <OwnWeddingError error={files.error} onRetry={() => void files.refetch()} />
    ) : (
      <FilesLoading />
    );
  return (
    <>
      <NeedsSignal>
        This is the list of your files. Opening one, printing the programme or sending AMPM a file
        needs a signal.
      </NeedsSignal>
      <OwnFiles projectId={projectId} files={files.data.items} />
      <AddFile projectId={projectId} />
      <ProgrammeFiles projectId={projectId} />
    </>
  );
}
