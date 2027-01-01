import { useState, type ReactNode } from "react";

import type { FunctionCheckIns } from "@ampm/core";

import { togetherAt, type DoorGuest } from "./check-ins.format";
import { InButton } from "./in-button";
import { TakeBackSheet } from "./take-back-sheet";
import { useCheckIn, type CheckInPress } from "./use-check-in";

export interface HomeDoorOptions {
  readonly projectId: string;
  readonly entry: FunctionCheckIns;
  readonly guests: readonly DoorGuest[];
  /** Whether guests are let in here: by somebody who may, and from the function's own day on. */
  readonly canMark: boolean;
}

export interface HomeDoorParts {
  /** The button that is one guest's: let them in, or since when they are. */
  readonly buttonOf: (
    guest: DoorGuest,
    look?: { readonly isMain?: boolean; readonly testPrefix?: string },
  ) => ReactNode;
  /** Null for whoever only reads it. */
  readonly press: CheckInPress | null;
  /** Those one press lets in: who isn't in yet, and didn't say that they can't come. */
  readonly together: readonly DoorGuest[];
  /** Asks before somebody is taken out again; to be drawn beside the buttons. */
  readonly sheet: ReactNode;
}

/**
 * What some guests of one household can be pressed for at a function's door (D-422).
 *
 *   const { buttonOf, together, sheet } = useHomeDoor({ projectId, entry, guests, canMark });
 */
export function useHomeDoor({ projectId, entry, guests, canMark }: HomeDoorOptions): HomeDoorParts {
  const presses = useCheckIn(projectId, entry);
  const [asked, setAsked] = useState<DoorGuest | null>(null);
  const [wasAsked, setWasAsked] = useState(false);
  const press = canMark ? presses : null;
  const onTakeBack = (guest: DoorGuest): void => {
    setWasAsked(true);
    setAsked(guest);
  };
  return {
    press,
    together: press ? togetherAt(guests, entry) : [],
    buttonOf: (guest, look) => <InButton {...{ guest, entry, press, onTakeBack }} {...look} />,
    // Pages of households stand at a door at once, so the sheet waits until it is wanted.
    sheet: wasAsked ? (
      <TakeBackSheet {...{ projectId, entry }} target={asked} onClose={() => setAsked(null)} />
    ) : null,
  };
}
