import { ConfirmSheet, SheetPageContext } from "@ampm/ui";

export interface UnsavedSheetProps {
  readonly isAsking: boolean;
  readonly onStay: () => void;
  readonly onLeave: () => void;
}

/**
 * Asks before a page's unsaved words are left behind. `useUnsavedPage` decides when it shows: on a
 * sign-out from another page the one that asks lies behind it, so the question is part of neither.
 *
 *   const page = useUnsavedPage(form.isChanged);
 *   <UnsavedSheet {...page} />
 */
export function UnsavedSheet({ isAsking, onStay, onLeave }: UnsavedSheetProps) {
  return (
    <SheetPageContext value={null}>
      <ConfirmSheet
        open={isAsking}
        onClose={onStay}
        title="Leave without saving?"
        description="What you haven’t saved will be lost."
        confirmLabel="Leave it"
        cancelLabel="Stay here"
        destructive
        onConfirm={onLeave}
        testID="unsaved"
      />
    </SheetPageContext>
  );
}
