import { useState } from "react";

import { useRejectHotelInfoRequest } from "@ampm/api-client";
import { ConfirmSheet, Input, useToast } from "@ampm/ui";

import { rejectReasonError } from "./info-request.form";
import { refusalOf } from "./info-request.refusal";
import { useResetOnOpen } from "./use-reset-on-open";

/** The reason's state, blank each time the confirm opens, the move, and why it cannot go yet. */
function useReject(open: boolean, requestId: string, reference: string, onClose: () => void) {
  const toast = useToast();
  const reject = useRejectHotelInfoRequest();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  useResetOnOpen(open, () => {
    setReason("");
    setError(undefined);
  });
  const onError = (refused: unknown): void => {
    const { message } = refusalOf(refused, "Could not reject the request");
    setError(message);
    toast.show({ title: message, tone: "danger" });
  };
  const confirm = (): void => {
    if (reject.isPending) return;
    const missing = rejectReasonError(reason);
    if (missing) return setError(missing);
    reject.mutate(
      { requestId, body: { reason: reason.trim() } },
      {
        onSuccess: () => {
          toast.show({ title: `${reference} rejected`, tone: "success" });
          onClose();
        },
        onError,
      },
    );
  };
  const change = (next: string): void => {
    setReason(next);
    setError(undefined);
  };
  return { reason, change, error, confirm, pending: reject.isPending };
}

export interface RejectRequestConfirmProps {
  readonly open: boolean;
  readonly requestId: string;
  readonly reference: string;
  readonly onClose: () => void;
}

/**
 * Reject a submitted or in-review request (plan §4.6, TW-100), with an internal reason (RESTRICTED-NOTES):
 * the hotel sees only a neutral "AMPM has closed this request" and no email is sent. The gold outline, as
 * it closes the request; a refusal shows the API's message under the reason.
 *
 *   <RejectRequestConfirm open={sheet === "reject"} requestId={request.id} reference={request.reference} onClose={close} />
 */
export function RejectRequestConfirm({
  open,
  requestId,
  reference,
  onClose,
}: RejectRequestConfirmProps) {
  const state = useReject(open, requestId, reference, onClose);
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title={`Reject ${reference}?`}
      description="The request closes. The hotel sees a neutral note and is not emailed. This cannot be undone."
      confirmLabel="Reject request"
      destructive
      loading={state.pending}
      onConfirm={state.confirm}
      testID="reject-request"
    >
      <Input
        label="Reason"
        required
        helpText="Internal only — the hotel never sees it."
        value={state.reason}
        onChangeText={state.change}
        errorText={state.error}
        multiline
        testID="reject-request-reason"
      />
    </ConfirmSheet>
  );
}
