import { useAddWeddingFile } from "@ampm/api-client";
import { weddingFileType, type WeddingFile, type WeddingFileType } from "@ampm/core";

import { SendFileSheet } from "@/features/files/send-file-sheet";
import type { FileToSend } from "@/features/files/use-send-file";

import { TEAM_ONLY } from "./wedding-files.format";

export interface NewerVersionSheetProps {
  readonly projectId: string;
  /** The file it takes the place of. */
  readonly file: WeddingFile;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * Puts a newer version in a file's place. The family goes on opening the one they were given until this one is shared.
 *
 *   <NewerVersionSheet projectId={wedding.id} file={file} isOpen={isReplacing} onClose={close} />
 */
export function NewerVersionSheet({ projectId, file, ...sheet }: NewerVersionSheetProps) {
  const add = useAddWeddingFile(projectId);
  const kept = weddingFileType.safeParse(file.type);
  if (!kept.success) return null;
  const { familyVersion, versionNumber, title } = file;
  return (
    <SendFileSheet
      {...sheet}
      title={`A newer version of ${title}`}
      submitLabel="Add this version"
      note={
        familyVersion === null
          ? TEAM_ONLY
          : `The family goes on opening version ${familyVersion} until this one is shared.`
      }
      types={[kept.data]}
      follows={{ type: kept.data, title }}
      send={{
        isPending: add.isPending,
        mutateAsync: (given: FileToSend<WeddingFileType>) =>
          add.mutateAsync({ ...given, replaces: file.id }),
      }}
      said={(name) => `Version ${versionNumber + 1} of ${name} is with the wedding`}
    />
  );
}
