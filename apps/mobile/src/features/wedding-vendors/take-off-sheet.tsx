import { useCancelVendorOption } from "@ampm/api-client";
import { vendorOptionCancelRequest, type VendorOptionItem } from "@ampm/core";
import { ConfirmSheet, Input } from "@ampm/ui";

import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

const REASON_MAX = 1000;
const noReason = () => ({ reason: "" });

export interface TakeOffSheetProps {
  readonly projectId: string;
  readonly option: VendorOptionItem;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** What the family is left with: nothing they saw, or one they can no longer choose. */
function whatHappens({ presentedAt, status }: VendorOptionItem): string {
  if (presentedAt === null) return "The family never saw them. The team can still find them here.";
  if (status === "option" || status === "shortlisted") {
    return "The family can’t choose them any more. They’re told it’s no longer on offer, and not why.";
  }
  return "The family chose them, so tell them first. The app says only that it’s no longer on offer.";
}

function useTakeOff({ projectId, option, isOpen, onClose }: TakeOffSheetProps) {
  const cancel = useCancelVendorOption(projectId, option.id);
  const change = useSheetChange(onClose);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, null, noReason);
  const checked = vendorOptionCancelRequest.safeParse(draft);
  const submit = (): void => {
    if (cancel.isPending) return;
    if (!checked.success) return setShowErrors(true);
    change(cancel, checked.data, ({ vendor }) => ({
      title: `${vendor.name} is off the wedding`,
      tone: "success",
    }));
  };
  const errorText = showErrors && !checked.success ? checked.error.issues[0]?.message : undefined;
  return { draft, patch, errorText, isPending: cancel.isPending, submit };
}

/**
 * Takes a vendor off the wedding, whatever the family said of it, with a reason only the team reads (D-330).
 *
 *   <TakeOffSheet projectId={wedding.id} option={option} isOpen={isOpen} onClose={close} />
 */
export function TakeOffSheet(props: TakeOffSheetProps) {
  const { option, isOpen, onClose } = props;
  const { draft, patch, errorText, isPending, submit } = useTakeOff(props);
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title={`Take ${option.vendor.name} off?`}
      description={whatHappens(option)}
      confirmLabel="Take them off"
      cancelLabel="Not now"
      destructive
      loading={isPending}
      onConfirm={submit}
      testID="take-off"
    >
      <Input
        label="Why"
        required
        multiline
        value={draft.reason}
        onChangeText={(reason) => patch({ reason })}
        placeholder="e.g. They asked for too much"
        maxLength={REASON_MAX}
        helpText="Only the team sees it"
        errorText={errorText}
        testID="take-off-reason"
      />
    </ConfirmSheet>
  );
}
