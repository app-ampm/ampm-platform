import { useCheckGuestsIn } from "@ampm/api-client";
import type { FunctionCheckIns } from "@ampm/core";

import { guestName } from "@/features/guests/guests.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { areInWords, type DoorGuest } from "./check-ins.format";

const STAY = (): void => undefined;

/** The presses at a door, for one household or one sheet. */
export interface CheckInPress {
  readonly letIn: (guests: readonly DoorGuest[]) => void;
  readonly takeBack: (guest: DoorGuest) => void;
  /** Whom a press is about that hasn't come back yet. */
  readonly pending: readonly string[];
}

/**
 * Lets guests in at a function, or takes it back, and says so (D-422); `onDone` closes the sheet it was pressed on.
 *
 *   const press = useCheckIn(wedding.id, entry);
 *   press.letIn([rohan, meera]);
 */
export function useCheckIn(
  projectId: string,
  { function: { id: functionId } }: Pick<FunctionCheckIns, "function">,
  onDone: () => void = STAY,
): CheckInPress {
  const check = useCheckGuestsIn(projectId);
  const change = useSheetChange(onDone);
  const { isPending, variables } = check;
  return {
    letIn: (guests) => {
      if (isPending || guests.length === 0) return;
      const guestIds = guests.map(({ id }) => id);
      change(check, { functionId, guestIds, isIn: true }, () => ({
        ...{ title: areInWords(guests), tone: "success" },
      }));
    },
    takeBack: (guest) => {
      if (isPending) return;
      change(check, { functionId, guestIds: [guest.id], isIn: false }, () => ({
        ...{ title: `${guestName(guest)} isn’t in after all`, tone: "success" },
      }));
    },
    pending: isPending ? variables.guestIds : [],
  };
}
