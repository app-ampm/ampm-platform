import { ConfirmSheet } from "@ampm/ui";

export interface UnsavedSheetProps {
  readonly isOpen: boolean;
  readonly onStay: () => void;
  readonly onLeave: () => void;
}

/** Asks before what is written and not saved is left behind. */
export function UnsavedSheet({ isOpen, onStay, onLeave }: UnsavedSheetProps) {
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onStay}
      title="Leave without saving?"
      description="What you wrote since the last save is lost."
      confirmLabel="Leave it"
      cancelLabel="Keep writing"
      destructive
      onConfirm={onLeave}
    />
  );
}
