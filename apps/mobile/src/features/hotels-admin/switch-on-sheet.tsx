import { ConfirmSheet, Text } from "@ampm/ui";

import type { ReadinessLine } from "./hotel-readiness";
import { ReadinessLines } from "./readiness-lines";

export interface SwitchOnSheetProps {
  readonly open: boolean;
  readonly hotelName: string;
  readonly missing: readonly ReadinessLine[];
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/**
 * Asks before a hotel that still lacks something is switched on for clients (`useSwitchOn`): what is
 * missing, and how to add it first. It never forbids: the Hotel team may have its reasons.
 */
export function SwitchOnSheet({
  open,
  hotelName,
  missing,
  onClose,
  onConfirm,
}: SwitchOnSheetProps) {
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title={`Show ${hotelName} to clients?`}
      description="Clients see it as soon as you save, and it still needs:"
      confirmLabel="Save and show it"
      cancelLabel="Go back"
      onConfirm={onConfirm}
      testID="hotel-switch-on"
    >
      <ReadinessLines lines={missing} testID="hotel-switch-on" />
      <Text variant="bodySmall" tone="muted">
        To add these first, go back and set the status to Draft.
      </Text>
    </ConfirmSheet>
  );
}
