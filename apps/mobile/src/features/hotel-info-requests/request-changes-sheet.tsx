import { useState } from "react";

import { useRequestHotelInfoRequestChanges } from "@ampm/api-client";
import type { HotelInfoRequestFullView } from "@ampm/core";
import { ConfirmSheet, Input, useToast } from "@ampm/ui";

import { HAND_BACK, tellsTheHotel } from "./hand-back-copy";
import { changesNoteError } from "./info-request.form";
import { refusalOf } from "./info-request.refusal";
import { useResetOnOpen } from "./use-reset-on-open";

type SentBackRequest = Pick<HotelInfoRequestFullView, "id" | "recipientEmail">;

/** The note's state, blank each time the sheet opens, the move, and why it cannot go yet. */
function useRequestChanges(open: boolean, requestId: string, onClose: () => void) {
  const toast = useToast();
  const requestChanges = useRequestHotelInfoRequestChanges();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  useResetOnOpen(open, () => {
    setNote("");
    setError(undefined);
  });
  const onError = (refused: unknown): void => {
    const { message } = refusalOf(refused, "Could not ask for changes");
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
          toast.show({ title: "The hotel is asked for changes", tone: "success" });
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
  readonly request: SentBackRequest;
  readonly onClose: () => void;
}

/**
 * Send a submitted request back for changes (plan §4.6, TW-100): submitted | in_review → changes_requested,
 * with a note the hotel reads in the form (never in the email). The link the hotel has works again
 * (D-280), and staff read who tells the hotel. The note is required; a refusal (a link ended too long ago)
 * shows the API's message under it.
 *
 *   <RequestChangesSheet open={sheet === "requestChanges"} request={request} onClose={close} />
 */
export function RequestChangesSheet({ open, request, onClose }: RequestChangesSheetProps) {
  const state = useRequestChanges(open, request.id, onClose);
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title="Ask for changes?"
      description={`${HAND_BACK} ${tellsTheHotel(request)}`}
      confirmLabel="Ask for changes"
      loading={state.pending}
      onConfirm={state.confirm}
      testID="request-changes"
    >
      <Input
        label="What should the hotel change?"
        required
        helpText="The hotel reads this in the form, never in the email."
        value={state.note}
        onChangeText={state.change}
        errorText={state.error}
        multiline
        testID="request-changes-note"
      />
    </ConfirmSheet>
  );
}
