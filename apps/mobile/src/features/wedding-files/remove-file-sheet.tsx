import { useMoveWeddingFile } from "@ampm/api-client";
import type { WeddingFile } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface RemoveFileSheetProps {
  readonly projectId: string;
  readonly file: WeddingFile;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Who loses it with the team, said before it goes. */
const lostBy = ({ byFamily, familyVersion }: WeddingFile): string => {
  if (byFamily) return "The family sent it, and won’t find it among their files any more.";
  return familyVersion === null
    ? "It goes for the whole team, with every version of it."
    : "It goes for the team and for the family, with every version of it.";
};

/**
 * Takes a file off a wedding, after a yes.
 *
 *   <RemoveFileSheet projectId={wedding.id} file={file} isOpen={isOpen} onClose={close} />
 */
export function RemoveFileSheet({ projectId, file, isOpen, onClose }: RemoveFileSheetProps) {
  const move = useMoveWeddingFile(projectId);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    if (move.isPending) return;
    change(move, { fileId: file.id, move: "remove" as const }, () => ({
      title: `${file.title} is off this wedding`,
      tone: "success",
    }));
  };
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title={`Take off ${file.title}?`}
      description={lostBy(file)}
      confirmLabel="Take it off"
      cancelLabel="Keep it"
      destructive
      loading={move.isPending}
      onConfirm={submit}
      testID="file-remove-confirm"
    />
  );
}
