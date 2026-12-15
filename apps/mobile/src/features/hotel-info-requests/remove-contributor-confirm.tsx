import { useRemoveHotelInfoRequestContributor } from "@ampm/api-client";
import { ConfirmSheet, useToast } from "@ampm/ui";

import { refusalOf } from "./info-request.refusal";

/** The contributor a confirm is about: their id and name, for the message and the move. */
export interface RemovableContributor {
  readonly id: string;
  readonly fullName: string;
}

export interface RemoveContributorConfirmProps {
  readonly open: boolean;
  readonly requestId: string;
  /** The contributor being removed, null while the confirm is closed. */
  readonly contributor: RemovableContributor | null;
  readonly onClose: () => void;
}

/**
 * Remove a contributor from a request under review (plan §4.6, TW-100): the person's sessions end at once
 * and their place among the request's people is freed. The gold outline; a refusal shows as a toast.
 *
 *   <RemoveContributorConfirm open={removing !== null} requestId={request.id} contributor={removing} onClose={close} />
 */
export function RemoveContributorConfirm({
  open,
  requestId,
  contributor,
  onClose,
}: RemoveContributorConfirmProps) {
  const toast = useToast();
  const remove = useRemoveHotelInfoRequestContributor();
  const confirm = (): void => {
    if (remove.isPending || !contributor) return;
    remove.mutate(
      { requestId, personId: contributor.id },
      {
        onSuccess: () => {
          toast.show({ title: `${contributor.fullName} removed`, tone: "success" });
          onClose();
        },
        onError: (refused) =>
          toast.show({
            title: refusalOf(refused, "Could not remove the person").message,
            tone: "danger",
          }),
      },
    );
  };
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title={contributor ? `Remove ${contributor.fullName}?` : "Remove contributor?"}
      description="Their sessions end at once and their place on the request is freed. They can be invited again with a new code."
      confirmLabel="Remove"
      destructive
      loading={remove.isPending}
      onConfirm={confirm}
      testID="remove-contributor"
    />
  );
}
