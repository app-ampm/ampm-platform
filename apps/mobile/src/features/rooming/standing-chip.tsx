import { hasLeft, type RoomPerson } from "@ampm/core";
import { StatusChip } from "@ampm/ui";

import { standingWords } from "./rooming.format";

export interface StandingChipProps {
  readonly person: Pick<RoomPerson, "standing">;
}

/**
 * Beside somebody who has a room or is on a journey: that they do not come after all, or have not said yes. Nothing for
 * one who comes.
 *
 *   <StandingChip person={person} />
 */
export function StandingChip({ person }: StandingChipProps) {
  const said = standingWords(person);
  if (!said) return null;
  return (
    <StatusChip
      label={said}
      tone={hasLeft(person) ? "danger" : "neutral"}
      size="sm"
      className="self-center"
    />
  );
}
