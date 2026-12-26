import type { FunctionCheckIns } from "@ampm/core";
import { Button, StatusChip } from "@ampm/ui";

import { guestName } from "@/features/guests/guests.format";

import { inSince, insideOf, type DoorGuest } from "./check-ins.format";
import type { CheckInPress } from "./use-check-in";

export interface InButtonProps {
  readonly guest: DoorGuest;
  readonly entry: FunctionCheckIns;
  /** Null for whoever only reads it, and before the function's own day. */
  readonly press: CheckInPress | null;
  /** Asks before somebody who is in is taken out again. */
  readonly onTakeBack: (guest: DoorGuest) => void;
}

/**
 * At the end of a guest's row: let them in, or since when they are.
 *
 *   <InButton {...{ guest, entry, press }} onTakeBack={setAsked} />
 */
export function InButton({ guest, entry, press, onTakeBack }: InButtonProps) {
  const inside = insideOf(entry, guest.id);
  if (!press) {
    if (!inside) return null;
    return <StatusChip size="sm" tone="success" label={inSince(inside)} />;
  }
  const isPending = press.pending.includes(guest.id);
  const name = guestName(guest);
  if (inside) {
    return (
      <Button
        size="sm"
        variant="secondary"
        icon="check"
        loading={isPending}
        onPress={() => onTakeBack(guest)}
        accessibilityLabel={`${name}. ${inSince(inside)}. Take it back`}
        testID={`in-${guest.id}`}
      >
        {inSince(inside)}
      </Button>
    );
  }
  return (
    <Button
      size="sm"
      variant="here"
      loading={isPending}
      onPress={() => press.letIn([guest])}
      accessibilityLabel={`Check in ${name}`}
      testID={`check-in-${guest.id}`}
    >
      Check in
    </Button>
  );
}
