import { useAddWeddingFile } from "@ampm/api-client";
import type { WeddingFileType } from "@ampm/core";

import { SendFileSheet } from "@/features/files/send-file-sheet";

import { TEAM_ONLY } from "./wedding-files.format";

export interface NewFileSheetProps {
  readonly projectId: string;
  readonly types: readonly WeddingFileType[];
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * Keeps a new file with a wedding, for the team alone.
 *
 *   <NewFileSheet projectId={wedding.id} types={addable} isOpen={isAdding} onClose={close} />
 */
export function NewFileSheet({ projectId, ...sheet }: NewFileSheetProps) {
  const add = useAddWeddingFile(projectId);
  return (
    <SendFileSheet
      {...sheet}
      title="Add a file"
      submitLabel="Add it"
      note={TEAM_ONLY}
      follows={null}
      send={add}
      said={(title) => `${title} is with the wedding`}
    />
  );
}
