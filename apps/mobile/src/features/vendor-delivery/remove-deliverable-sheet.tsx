import { useRemoveVendorDeliverable } from "@ampm/api-client";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { DeliverableAsk } from "./deliverable-row";

/** Asks before something that was never to come is taken off a vendor's list. */
export function RemoveDeliverableSheet({
  projectId,
  optionId,
  deliverable,
  onClose,
}: DeliverableAsk) {
  const shown = useLast(deliverable);
  const remove = useRemoveVendorDeliverable(projectId, optionId, shown?.id ?? "");
  const change = useSheetChange(onClose);
  const submit = (): void => {
    if (deliverable === null || remove.isPending) return;
    change(remove, undefined, () => ({ title: "It’s off the list", tone: "success" }));
  };
  return (
    <ConfirmSheet
      open={deliverable !== null}
      onClose={onClose}
      title="Take it off the list?"
      description={`${shown?.title ?? "It"} was never to come, so nobody waits for it any more.`}
      confirmLabel="Take it off"
      cancelLabel="Not now"
      destructive
      loading={remove.isPending}
      onConfirm={submit}
      testID="deliverable-remove"
    />
  );
}
