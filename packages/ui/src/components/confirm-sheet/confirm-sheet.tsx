import type { ReactNode } from "react";

import { Sheet } from "../sheet";
import { Text } from "../text";
import { ConfirmActions } from "./confirm-actions";

export interface ConfirmSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  /** The dismiss label; defaults to `uiCopy.cancel`. */
  readonly cancelLabel?: string | undefined;
  /** An outlined confirm for a destructive step; the dark button of an ivory card for a positive one. */
  readonly destructive?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly onConfirm: () => void;
  /** What the step needs beyond a yes, under the description: a reason to give, say. */
  readonly children?: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * A confirmation on a sheet: the action, then Cancel. Used to confirm a step that is consequential or
 * hard to reverse: disabling an account, resetting an authenticator, closing or merging a lead.
 *
 *   <ConfirmSheet open={open} onClose={close} title="Disable Eva?" description="…" confirmLabel="Disable" destructive onConfirm={disable} />
 *   <ConfirmSheet … confirmLabel="Revoke" destructive onConfirm={revoke}><Input label="Reason" … /></ConfirmSheet>
 */
export function ConfirmSheet({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  onConfirm,
  children,
  testID,
}: ConfirmSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      tone="ivory"
      testID={testID}
      footer={
        <ConfirmActions
          {...{ confirmLabel, cancelLabel, destructive, loading, onConfirm, onClose, testID }}
        />
      }
    >
      <Text variant="body" tone="body">
        {description}
      </Text>
      {children}
    </Sheet>
  );
}
