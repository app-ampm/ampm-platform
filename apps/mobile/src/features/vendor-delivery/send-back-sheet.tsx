import { useMoveVendorDeliverable } from "@ampm/api-client";
import { vendorDeliverableMoveRequest } from "@ampm/core";
import { ConfirmSheet, Input } from "@ampm/ui";

import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { DeliverableAsk } from "./deliverable-row";

const REASON_MAX = 2000;
const noReason = () => ({ reason: "" });

/**
 * Sends something a vendor brought back to be put right, with what is wrong with it (permission-matrix §7).
 *
 *   <SendBackSheet projectId={wedding.id} optionId={option.id} deliverable={leaving} onClose={close} />
 */
export function SendBackSheet({ projectId, optionId, deliverable, onClose }: DeliverableAsk) {
  const isOpen = deliverable !== null;
  const shown = useLast(deliverable);
  const move = useMoveVendorDeliverable(projectId, optionId, shown?.id ?? "");
  const change = useSheetChange(onClose);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, null, noReason);
  const checked = vendorDeliverableMoveRequest.safeParse({ to: "rejected", ...draft });
  const submit = (): void => {
    if (!isOpen || move.isPending) return;
    if (!checked.success) return setShowErrors(true);
    change(move, checked.data, () => ({ title: "It’s to be put right", tone: "success" }));
  };
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title="Send it back?"
      description={`${shown?.title ?? "It"} stays on the list until it’s put right. Nobody writes to the vendor from here, so tell them too.`}
      confirmLabel="Send it back"
      cancelLabel="Not now"
      destructive
      loading={move.isPending}
      onConfirm={submit}
      testID="send-back"
    >
      <Input
        label="What to put right"
        required
        multiline
        value={draft.reason}
        onChangeText={(reason) => patch({ reason })}
        placeholder="e.g. Two pages are missing"
        maxLength={REASON_MAX}
        helpText="Only the team sees it"
        errorText={showErrors && !checked.success ? checked.error.issues[0]?.message : undefined}
        testID="send-back-reason"
      />
    </ConfirmSheet>
  );
}
