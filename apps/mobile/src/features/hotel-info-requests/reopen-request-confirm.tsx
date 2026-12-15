import { useReopenHotelInfoRequest } from "@ampm/api-client";
import { ConfirmSheet, useToast } from "@ampm/ui";

import { refusalOf } from "./info-request.refusal";

export interface ReopenRequestConfirmProps {
  readonly open: boolean;
  readonly requestId: string;
  readonly reference: string;
  readonly onClose: () => void;
}

/**
 * Reopen a merged request (plan §4.6, TW-100): merged → changes_requested, so the hotel can revise its
 * answers and submit again. A refusal — another request already live for the hotel — shows as a toast.
 *
 *   <ReopenRequestConfirm open={sheet === "reopen"} requestId={request.id} reference={request.reference} onClose={close} />
 */
export function ReopenRequestConfirm({
  open,
  requestId,
  reference,
  onClose,
}: ReopenRequestConfirmProps) {
  const toast = useToast();
  const reopen = useReopenHotelInfoRequest();
  const confirm = (): void => {
    if (reopen.isPending) return;
    reopen.mutate(
      { requestId },
      {
        onSuccess: () => {
          toast.show({ title: `${reference} reopened`, tone: "success" });
          onClose();
        },
        onError: (refused) =>
          toast.show({
            title: refusalOf(refused, "Could not reopen the request").message,
            tone: "danger",
          }),
      },
    );
  };
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title={`Reopen ${reference}?`}
      description="The hotel's form unlocks so they can revise their answers and submit again. The merged record stays until they resubmit."
      confirmLabel="Reopen"
      loading={reopen.isPending}
      onConfirm={confirm}
      testID="reopen-request"
    />
  );
}
