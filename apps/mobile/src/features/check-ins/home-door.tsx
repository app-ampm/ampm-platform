import type { ReactNode } from "react";

import { Button } from "@ampm/ui";

import { togetherWords, type DoorGuest } from "./check-ins.format";
import { useHomeDoor, type HomeDoorOptions } from "./use-home-door";

export interface HomeDoorProps extends HomeDoorOptions {
  readonly home: { readonly id: string; readonly name: string };
  /** Letting all of them in is what the page is for just now, so its button is the gold one. */
  readonly isMain: boolean;
  /** The household's people, each with the button that is theirs. */
  readonly children: (buttonOf: (guest: DoorGuest) => ReactNode) => ReactNode;
}

/**
 * A household at a function's door: a button for each of them, and under them one for all who are still to come (D-422). On
 * the household that somebody looked for, and on the only one of the page that checks guests in.
 *
 *   <HomeDoor {...{ projectId, entry, home, guests }} canMark isMain>
 *     {(buttonOf) => guests.map((guest) => <Row key={guest.id}>{buttonOf(guest)}</Row>)}
 *   </HomeDoor>
 */
export function HomeDoor({ home, isMain, children, ...options }: HomeDoorProps) {
  const { buttonOf, press, together, sheet } = useHomeDoor(options);
  const words = togetherWords(together.length);
  return (
    <>
      {children((guest) => buttonOf(guest))}
      {press && together.length > 1 ? (
        <Button
          fullWidth
          size="lg"
          variant={isMain ? "primary" : "secondary"}
          loading={press.pending.length > 1}
          onPress={() => press.letIn(together)}
          accessibilityLabel={`${home.name}: ${words}`}
          testID={`check-in-all-${home.id}`}
        >
          {words}
        </Button>
      ) : null}
      {sheet}
    </>
  );
}
