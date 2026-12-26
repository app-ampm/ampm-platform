import { CUE_REASON_MAX, type Cue } from "@ampm/core";
import { ConfirmSheet, Input } from "@ampm/ui";

import { withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";

import type { LivePresses } from "./use-live-presses";

export interface SkipSheetProps {
  /** Null while the sheet is closed. */
  readonly target: Cue | null;
  readonly presses: Pick<LivePresses, "skip" | "isBusy">;
  readonly onClose: () => void;
}

const EMPTY = () => ({ reason: "" });

/**
 * Skip a moment, and say why: whoever was to call it reads the reason on the sheet.
 *
 *   <SkipSheet target={cue} presses={presses} onClose={close} />
 */
export function SkipSheet({ target, presses, onClose }: SkipSheetProps) {
  const isOpen = target !== null;
  const cue = useAtOpening(isOpen, target);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, cue, EMPTY);
  const reason = withoutNul(draft.reason).trim();
  const error = reason === "" ? "Say why it is skipped" : undefined;
  const submit = (): void => {
    if (!cue) return;
    setShowErrors(error !== undefined);
    if (!error) presses.skip(cue, reason, onClose);
  };
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title={`Skip ${cue?.title ?? "this"}?`}
      description="It stays on the sheet as skipped, with your words. You can put it back."
      confirmLabel="Skip it"
      cancelLabel="Keep it"
      loading={presses.isBusy}
      onConfirm={submit}
      testID="cue-skip"
    >
      <Input
        label="Why"
        required
        multiline
        placeholder="e.g. The rain started, so there are no fireworks"
        value={draft.reason}
        onChangeText={(text) => patch({ reason: text })}
        errorText={showErrors ? error : undefined}
        maxLength={CUE_REASON_MAX}
        testID="cue-skip-reason"
      />
    </ConfirmSheet>
  );
}
