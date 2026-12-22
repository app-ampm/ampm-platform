import { useState } from "react";

import { useUpdateEnquiryNote } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { useRefusalWords } from "@/features/own-weddings/use-refusal-words";

export interface EnquiryNoteEditor {
  readonly isEditing: boolean;
  readonly open: () => void;
  readonly close: () => void;
  /** Saves the note; null clears it. */
  readonly save: (value: string | null) => void;
  readonly isSaving: boolean;
}

/** The client's own note on an enquiry, being edited and saved. */
export function useEnquiryNote(enquiry: HotelEnquiryClientDetailView): EnquiryNoteEditor {
  const toast = useToast();
  const refusalWords = useRefusalWords();
  const update = useUpdateEnquiryNote(enquiry.id);
  const [isEditing, setIsEditing] = useState(false);
  const save = (value: string | null): void =>
    update.mutate(
      { notesClient: value },
      {
        onSuccess: () => setIsEditing(false),
        onError: (error) =>
          toast.show({
            title: refusalWords(error, "We couldn’t save your note. Try again."),
            tone: "danger",
          }),
      },
    );
  return {
    isEditing,
    open: () => setIsEditing(true),
    close: () => setIsEditing(false),
    save,
    isSaving: update.isPending,
  };
}
