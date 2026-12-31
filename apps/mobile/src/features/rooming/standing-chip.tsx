import { hasLeft, type RoomPerson } from "@ampm/core";

import { StatusMark } from "@/components/status-mark";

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
  return <StatusMark label={said} tone={hasLeft(person) ? "danger" : "neutral"} />;
}
