import type { FunctionCheckIns } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { guestName } from "@/features/guests/guests.format";
import { useLast } from "@/features/weddings/use-last";

import type { DoorGuest } from "./check-ins.format";
import { useCheckIn } from "./use-check-in";

export interface TakeBackSheetProps {
  readonly projectId: string;
  readonly entry: FunctionCheckIns;
  /** Null while the sheet is closed. */
  readonly target: DoorGuest | null;
  readonly onClose: () => void;
}

/**
 * Says that somebody isn't in after all, once more is asked: it takes the time they came at with it.
 *
 *   <TakeBackSheet {...{ projectId, entry }} target={guest} onClose={close} />
 */
export function TakeBackSheet({ projectId, entry, target, onClose }: TakeBackSheetProps) {
  const { takeBack, pending } = useCheckIn(projectId, entry, onClose);
  const last = useLast(target);
  return (
    <ConfirmSheet
      open={target !== null}
      onClose={onClose}
      title={`Is ${last ? guestName(last) : "this guest"} not in after all?`}
      description="The time they came at goes with it. You can check them in again."
      confirmLabel="Not in after all"
      cancelLabel="They’re in"
      loading={pending.length > 0}
      onConfirm={() => target && takeBack(target)}
      testID="check-in-back"
    />
  );
}
