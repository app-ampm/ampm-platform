import { useState } from "react";

import { useReopenHotelInfoRequest } from "@ampm/api-client";
import type { HotelInfoRequestFullView } from "@ampm/core";
import { ConfirmSheet, Input, useToast } from "@ampm/ui";

import { reopenNoteError } from "./info-request.form";
import { refusalOf } from "./info-request.refusal";
import { useResetOnOpen } from "./use-reset-on-open";

type ReopenedRequest = Pick<HotelInfoRequestFullView, "id" | "reference" | "recipientEmail">;

/** The note's state, blank each time the sheet opens, the move, and why it cannot go yet. */
function useReopen(open: boolean, request: ReopenedRequest, onClose: () => void) {
  const toast = useToast();
  const reopen = useReopenHotelInfoRequest();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  useResetOnOpen(open, () => {
    setNote("");
    setError(undefined);
  });
  const confirm = (): void => {
    if (reopen.isPending) return;
    const tooLong = reopenNoteError(note);
    if (tooLong) return setError(tooLong);
    reopen.mutate(
      { requestId: request.id, body: { note: note.trim() || null } },
      {
        onSuccess: () => {
          toast.show({ title: `${request.reference} is open again`, tone: "success" });
          onClose();
        },
        onError: (refused) => {
          const { message } = refusalOf(refused, "Could not open it again");
          setError(message);
          toast.show({ title: message, tone: "danger" });
        },
      },
    );
  };
  const change = (next: string): void => {
    setNote(next);
    setError(undefined);
  };
  return { note, change, error, confirm, pending: reopen.isPending };
}

const OPENS =
  "The hotel can change its answers and send it back, with the link it already has. Our own details stay as they are until then.";

/** What opening the form again does, and who tells the hotel. */
const descriptionOf = (request: ReopenedRequest): string =>
  request.recipientEmail === null
    ? `${OPENS} We have no email address for the hotel here, so tell them yourself.`
    : `${OPENS} We email them to say so.`;

export interface ReopenRequestConfirmProps {
  readonly open: boolean;
  readonly request: ReopenedRequest;
  readonly onClose: () => void;
}

/**
 * Reopen a merged request (plan §4.6, TW-100): merged → changes_requested, so the hotel can revise its
 * answers and submit again. The hotel is emailed, its link works again, and it reads the optional note in
 * the form (D-279). A refusal (another request already live for the hotel, a link ended too long ago)
 * shows under the note.
 *
 *   <ReopenRequestConfirm open={sheet === "reopen"} request={request} onClose={close} />
 */
export function ReopenRequestConfirm({ open, request, onClose }: ReopenRequestConfirmProps) {
  const state = useReopen(open, request, onClose);
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title="Open this form again?"
      description={descriptionOf(request)}
      confirmLabel="Open it again"
      loading={state.pending}
      onConfirm={state.confirm}
      testID="reopen-request"
    >
      <Input
        label="What should the hotel change? (optional)"
        helpText="The hotel reads this in the form, never in the email."
        value={state.note}
        onChangeText={state.change}
        errorText={state.error}
        multiline
        testID="reopen-request-note"
      />
    </ConfirmSheet>
  );
}
