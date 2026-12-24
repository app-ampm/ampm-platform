import type { WeddingFile } from "@ampm/core";

import { useLast } from "@/features/weddings/use-last";

import { FileSheet } from "./file-sheet";
import { NewFileSheet } from "./new-file-sheet";
import { NewerVersionSheet } from "./newer-version-sheet";
import { RemoveFileSheet } from "./remove-file-sheet";
import type { FilePermissions } from "./use-file-permissions";

/** Which sheet is over the page, one at a time, and the file it is about. */
export type OpenSheet =
  | { readonly kind: "add" }
  | { readonly kind: "file" | "replace" | "remove"; readonly fileId: string };

export interface FileSheetsProps {
  readonly projectId: string;
  readonly files: readonly WeddingFile[];
  readonly permissions: Pick<FilePermissions, "addable" | "rightsOn">;
  readonly sheet: OpenSheet | null;
  readonly onSheet: (sheet: OpenSheet | null) => void;
}

interface OfFileProps extends Pick<FileSheetsProps, "projectId" | "onSheet"> {
  readonly file: WeddingFile;
  readonly rightsOn: FilePermissions["rightsOn"];
  readonly isOn: (kind: OpenSheet["kind"]) => boolean;
}

/** The sheets of one file: itself, a newer version of it, and the question before it goes. */
function SheetsOfFile({ rightsOn, isOn, onSheet, ...of }: OfFileProps) {
  const { file } = of;
  const about = { ...of, onClose: () => onSheet(null) };
  return (
    <>
      <FileSheet
        {...about}
        rights={rightsOn(file)}
        isOpen={isOn("file")}
        onReplace={() => onSheet({ kind: "replace", fileId: file.id })}
        onRemove={() => onSheet({ kind: "remove", fileId: file.id })}
      />
      <NewerVersionSheet {...about} isOpen={isOn("replace")} />
      <RemoveFileSheet {...about} isOpen={isOn("remove")} />
    </>
  );
}

/**
 * What lies over a wedding's files: adding one, one file and what can be done with it, a newer version of it, and the
 * question before it goes.
 *
 *   <FileSheets projectId={wedding.id} files={items} permissions={permissions} sheet={sheet} onSheet={setSheet} />
 */
export function FileSheets({ projectId, files, permissions, sheet, onSheet }: FileSheetsProps) {
  const { addable, rightsOn } = permissions;
  const named = sheet && sheet.kind !== "add" ? sheet.fileId : null;
  // Gone from the list means somebody took it off or put a newer one in its place: the sheet closes with it.
  const file = files.find(({ id }) => id === named) ?? null;
  const shown = useLast(file);
  const isOn = (kind: OpenSheet["kind"]): boolean => file !== null && sheet?.kind === kind;
  return (
    <>
      <NewFileSheet
        projectId={projectId}
        types={addable}
        isOpen={sheet?.kind === "add"}
        onClose={() => onSheet(null)}
      />
      {shown ? (
        <SheetsOfFile projectId={projectId} file={shown} {...{ rightsOn, isOn, onSheet }} />
      ) : null}
    </>
  );
}
