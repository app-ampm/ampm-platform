import { useState } from "react";

import { useRequestHotelInfoRequestChanges } from "@ampm/api-client";
import { ConfirmSheet, Input, useToast } from "@ampm/ui";

import { changesNoteError } from "./info-request.form";
import { refusalOf } from "./info-request.refusal";
import { useResetOnOpen } from "./use-reset-on-open";

/** The note's state, blank each time the sheet opens, the move, and why it cannot go yet. */
function useRequestChanges(
  open: boolean,
  requestId: string,
  reference: string,
  onClose: () => void,
) {
  const toast = useToast();
  const requestChanges = useRequestHotelInfoRequestChanges();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  useResetOnOpen(open, () => {
    setNote("");
    setError(undefined);
  });
  const onError = (refused: unknown): void => {
    const { message } = refusalOf(refused, "Could not request changes");
    setError(message);
    toast.show({ title: message, tone: "danger" });
  };
  const confirm = (): void => {
    if (requestChanges.isPending) return;
    const missing = changesNoteError(note);
    if (missing) return setError(missing);
    requestChanges.mutate(
      { requestId, body: { note: note.trim() } },
      {
        onSuccess: () => {
          toast.show({ title: `Changes requested on ${reference}`, tone: "success" });
          onClose();
        },
        onError,
      },
    );
  };
  const change = (next: string): void => {
    setNote(next);
    setError(undefined);
  };
  return { note, change, error, confirm, pending: requestChanges.isPending };
}

export interface RequestChangesSheetProps {
  readonly open: boolean;
  readonly requestId: string;
  readonly reference: string;
  readonly onClose: () => void;
}

/**
 * Send a submitted request back for changes (plan §4.6, TW-100): submitted | in_review → changes_requested,
 * with a note the hotel reads in the form (never in the email). The note is required; a refusal shows the
 * API's message under it.
 *
 *   <RequestChangesSheet open={sheet === "requestChanges"} requestId={request.id} reference={request.reference} onClose={close} />
 */
export function RequestChangesSheet({
  open,
  requestId,
  reference,
  onClose,
}: RequestChangesSheetProps) {
  const state = useRequestChanges(open, requestId, reference, onClose);
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title={`Request changes on ${reference}?`}
      description="The hotel's form unlocks and they are emailed that changes were requested. They read your note in the form."
      confirmLabel="Request changes"
      loading={state.pending}
      onConfirm={state.confirm}
      testID="request-changes"
    >
      <Input
        label="What should the hotel change?"
        required
        helpText="The hotel reads this in the form."
        value={state.note}
        onChangeText={state.change}
        errorText={state.error}
        multiline
        testID="request-changes-note"
      />
    </ConfirmSheet>
  );
}
