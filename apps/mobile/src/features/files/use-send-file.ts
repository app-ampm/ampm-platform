import type { UseMutationResult } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { contentKindAccept, documentTypeKinds, isAppError, type WeddingFileType } from "@ampm/core";
import { pickFile, useToast, type PickedFile } from "@ampm/ui";

import { uploadRefusalMessage } from "@/features/hotels-admin/document-upload.form";
import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkFileDraft,
  draftOfFile,
  withFile,
  type FileDraft,
  type FollowedFile,
} from "./send-file-form";

export interface FileToSend<T extends WeddingFileType> {
  readonly type: T;
  readonly title: string;
  readonly file: BodyInit;
}

export interface SendFileTarget<T extends WeddingFileType, Answer> {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** What they may send; not asked for a newer copy. */
  readonly types: readonly T[];
  /** The file a newer copy takes the place of; null sends one of its own. */
  readonly follows: FollowedFile<T> | null;
  readonly send: Pick<UseMutationResult<Answer, Error, FileToSend<T>>, "mutateAsync" | "isPending">;
  /** Said once it is there, by its name. */
  readonly said: (title: string) => string;
}

const LABELS = { type: "What it is", file: "The file", title: "What to call it" } as const;
const ORDER = ["type", "file", "title"] as const;

/** Closes the sheet when a change is through, unless they closed it meanwhile and have another open. */
function useCloseIfShown(isOpen: boolean, onClose: () => void): () => void {
  const isShown = useRef(isOpen);
  useEffect(() => {
    isShown.current = isOpen;
  }, [isOpen]);
  return () => {
    if (isShown.current) onClose();
  };
}

/** Picks a file of the kinds this one may be, or of any of them until that is said. A phone app has no dialog yet. */
function useChooseFile(types: readonly WeddingFileType[]) {
  const toast = useToast();
  return async (): Promise<PickedFile | null> => {
    const kinds = new Set(types.flatMap((type) => documentTypeKinds(type)));
    const picked = await pickFile(contentKindAccept([...kinds]));
    if (!picked) toast.show({ title: "Add files from the website", tone: "info" });
    return picked;
  };
}

/** Whether a refusal is about the file that was sent, to be read under it; else it is about the page being out of date. */
const isAboutTheFile = (error: Error): boolean =>
  isAppError(error) && error.code !== "not_found" && error.code !== "conflict";

/**
 * The state, the checks and the sending of a file for a wedding. The server types it by what is in it and scans it; what
 * it says against the file is read under it, and the sheet stays open.
 *
 *   const form = useSendFile({ isOpen, onClose, types, follows: null, send: add, said });
 */
export function useSendFile<T extends WeddingFileType, Answer>(target: SendFileTarget<T, Answer>) {
  const { isOpen, onClose, types, send, said } = target;
  const follows = useAtOpening(isOpen, target.follows);
  const sheet = useSheetDraft<FollowedFile<T> | null, FileDraft<T>>(isOpen, follows, draftOfFile);
  const { draft, showErrors, setShowErrors } = sheet;
  const patch = (next: Partial<FileDraft<T>>): void => sheet.patch({ refusal: null, ...next });
  const change = useSheetChange(useCloseIfShown(isOpen, onClose));
  const checks = useBlockedSave(LABELS, ORDER);
  const pick = useChooseFile(draft.type ? [draft.type] : types);
  const choose = async (): Promise<void> => {
    const picked = await pick();
    if (picked) patch(withFile(draft, picked));
  };
  const refused = (error: Error): boolean => {
    if (!isAboutTheFile(error)) return false;
    sheet.patch({ refusal: uploadRefusalMessage(error) });
    return true;
  };
  const submit = (): void => {
    if (send.isPending) return;
    const errors = checkFileDraft({ ...draft, refusal: null }, true);
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors) || !draft.type || !draft.file) return;
    const title = draft.title.trim();
    const given = { type: draft.type, title, file: draft.file.file };
    change(send, given, () => ({ title: said(title), tone: "success" }), refused);
  };
  return {
    draft,
    patch,
    follows,
    errors: checkFileDraft(draft, showErrors),
    labels: LABELS,
    fieldRef: checks.fieldRef,
    choose: () => void choose(),
    submit,
    isPending: send.isPending,
  };
}

export type SendFileForm<T extends WeddingFileType> = ReturnType<typeof useSendFile<T, unknown>>;
