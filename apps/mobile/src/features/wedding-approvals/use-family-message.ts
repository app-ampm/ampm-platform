import type { UseMutationResult } from "@tanstack/react-query";

import { DOCUMENT_UPLOAD_TYPES, isAppError } from "@ampm/core";
import { pickFile, useToast, type PickedFile } from "@ampm/ui";

/*
 * The message or letter that shows what one of the family said, on a form that writes their answer down (P-9): it is
 * picked, kept with the record they answered about, and then named in the answer.
 */

export interface FamilyMessage {
  readonly file: PickedFile | null;
  /** The file once it is kept, so that a second try doesn't send it again. */
  readonly documentId: string | null;
}

type Patch = (next: FamilyMessage) => void;

/** Picks the family's message, in a browser; an app on a phone has no file dialog yet. */
export function useChooseMessage(patch: Patch): () => void {
  const toast = useToast();
  const choose = async (): Promise<void> => {
    const file = await pickFile(DOCUMENT_UPLOAD_TYPES.join(","));
    if (!file) {
      toast.show({ title: "Attach files from the website", tone: "info" });
      return;
    }
    patch({ file, documentId: null });
  };
  return () => void choose();
}

type Keep = Pick<
  UseMutationResult<{ readonly documentId: string }, Error, { readonly file: BodyInit }>,
  "mutate" | "isPending"
>;

/**
 * Keeps their message with its record, unless it is kept already, then hands on what to name it by.
 *
 *   const message = useKeepMessage(useAddApprovalEvidence(approval.id), patch);
 *   message.kept(draft, (documentId) => save(documentId));
 */
export function useKeepMessage(keep: Keep, patch: Patch) {
  const toast = useToast();
  const kept = (
    { file, documentId }: FamilyMessage,
    then: (documentId: string | null) => void,
  ): void => {
    if (!file || documentId) return then(documentId);
    keep.mutate(
      { file: file.file },
      {
        onSuccess: (evidence) => {
          patch({ file, documentId: evidence.documentId });
          then(evidence.documentId);
        },
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "Their message didn’t reach us. Try again.",
            tone: "danger",
          }),
      },
    );
  };
  return { kept, isPending: keep.isPending };
}
