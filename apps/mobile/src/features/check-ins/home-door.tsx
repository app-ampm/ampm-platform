import { useState, type ReactNode } from "react";

import type { FunctionCheckIns } from "@ampm/core";
import { Button } from "@ampm/ui";

import { togetherAt, togetherWords, type DoorGuest } from "./check-ins.format";
import { InButton } from "./in-button";
import { TakeBackSheet } from "./take-back-sheet";
import { useCheckIn } from "./use-check-in";

export interface HomeDoorProps {
  readonly projectId: string;
  readonly entry: FunctionCheckIns;
  readonly home: { readonly id: string; readonly name: string };
  readonly guests: readonly DoorGuest[];
  /** Whether guests are let in here: by somebody who may, and from the function's own day on. */
  readonly canMark: boolean;
  /** Letting all of them in is what the page is for just now, so its button is the gold one. */
  readonly isMain: boolean;
  /** The household's people, each with the button that is theirs. */
  readonly children: (buttonOf: (guest: DoorGuest) => ReactNode) => ReactNode;
}

/**
 * A household at a function's door: a button for each of them, and one for all who are still to come (D-422). On the page
 * that checks guests in, and on the household that somebody looked for.
 *
 *   <HomeDoor {...{ projectId, entry, home, guests }} canMark isMain>
 *     {(buttonOf) => guests.map((guest) => <Row key={guest.id}>{buttonOf(guest)}</Row>)}
 *   </HomeDoor>
 */
export function HomeDoor(props: HomeDoorProps) {
  const { projectId, entry, home, guests, canMark, isMain, children } = props;
  const presses = useCheckIn(projectId, entry);
  const [asked, setAsked] = useState<DoorGuest | null>(null);
  const [wasAsked, setWasAsked] = useState(false);
  const press = canMark ? presses : null;
  const together = togetherAt(guests, entry);
  const words = togetherWords(together.length);
  const onTakeBack = (guest: DoorGuest): void => {
    setWasAsked(true);
    setAsked(guest);
  };
  return (
    <>
      {children((guest) => (
        <InButton {...{ guest, entry, press, onTakeBack }} />
      ))}
      {press && together.length > 1 ? (
        <Button
          fullWidth
          icon="check"
          variant={isMain ? "primary" : "secondary"}
          loading={press.pending.length > 1}
          onPress={() => press.letIn(together)}
          accessibilityLabel={`${home.name}: ${words}`}
          testID={`check-in-all-${home.id}`}
        >
          {words}
        </Button>
      ) : null}
      {/* Pages of households stand at a door at once, so the sheet waits until it is wanted. */}
      {wasAsked ? (
        <TakeBackSheet {...{ projectId, entry }} target={asked} onClose={() => setAsked(null)} />
      ) : null}
    </>
  );
}
