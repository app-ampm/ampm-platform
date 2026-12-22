import { uiCopy } from "../../copy";
import { Button } from "../button";
import { Stack } from "../layout";

export interface ConfirmActionsProps {
  readonly confirmLabel: string;
  /** The dismiss label; defaults to `uiCopy.cancel`. */
  readonly cancelLabel?: string | undefined;
  readonly destructive: boolean;
  readonly loading: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
  readonly testID?: string | undefined;
}

/** The two buttons of a question: the step, then Cancel; both wait while it runs. */
export function ConfirmActions({
  confirmLabel,
  cancelLabel,
  destructive,
  loading,
  onConfirm,
  onClose,
  testID,
}: ConfirmActionsProps) {
  return (
    <Stack gap={2}>
      <Button
        fullWidth
        variant={destructive ? "destructive" : "highlight"}
        loading={loading}
        onPress={onConfirm}
        testID={testID ? `${testID}-confirm` : undefined}
      >
        {confirmLabel}
      </Button>
      <Button fullWidth variant="secondary" disabled={loading} onPress={onClose}>
        {cancelLabel ?? uiCopy.cancel}
      </Button>
    </Stack>
  );
}
