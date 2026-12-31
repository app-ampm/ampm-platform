import { useState } from "react";

import { useAddClientFile, useClientFiles } from "@ampm/api-client";
import { FAMILY_FILE_TYPES, type FamilyFile } from "@ampm/core";
import { Button, EmptyState, Skeleton, Stack, Text } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { FileChips } from "@/features/files/file-chips";
import { NeedsSignal } from "@/features/day-phone/needs-signal";
import { SendFileSheet } from "@/features/files/send-file-sheet";
import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";

import { FamilyFileList } from "./family-file-list";
import { familyFilesChips, familyFilesIn, type FamilyFilesView } from "./family-files.format";
import { ProgrammeFiles } from "./programme-files";
import { useCanAddFile } from "./use-can-add-file";

const SEND_TITLE = "Send us a file";

const FilesLoading = () => (
  <Stack
    gap={9}
    testID="family-files-loading"
    accessible
    accessibilityRole="progressbar"
    accessibilityLabel="Loading your files"
  >
    <Skeleton className="h-64 w-full rounded-md" />
    <Skeleton className="h-40 w-full rounded-md" />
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
    <Stack gap={5} testID="family-files">
      <FileChips chips={chips} view={shown} onView={setView} />
      <FamilyFileList projectId={projectId} files={familyFilesIn(shown, files)} />
    </Stack>
  );
}

/** The way to send AMPM something of their own, on the page's ivory card (AFiles). */
function SendAFile({ projectId }: { readonly projectId: string }) {
  const [isOpen, setOpen] = useState(false);
  const add = useAddClientFile(projectId);
  if (!useCanAddFile(projectId)) return null;
  return (
    <>
      <Panel tone="ivory" title={SEND_TITLE}>
        <Text className="text-md">
          A guest list, a signed paper, a picture you like. Please don’t send passports here.
        </Text>
        <Button size="lg" fullWidth onPress={() => setOpen(true)} testID="file-add">
          Choose a file
        </Button>
      </Panel>
      <SendFileSheet
        title={SEND_TITLE}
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
 * The files of a family's own wedding (CP-38, AFiles, D-339): what AMPM shared, the papers of what they were sent, and
 * what they sent themselves; beside them the way to send another, and their programme to print or to have in a calendar.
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
      <PageColumns
        main={<OwnFiles projectId={projectId} files={files.data.items} />}
        side={
          <>
            <SendAFile projectId={projectId} />
            {files.data.items.length > 0 ? (
              <NotePanel
                icon="lock"
                title="Each link works for 15 minutes"
                text="So a forwarded message can’t open your files later."
              />
            ) : null}
            <ProgrammeFiles projectId={projectId} />
          </>
        }
      />
    </>
  );
}
