import { useSayDeparted } from "@ampm/api-client";
import { LEFT_AT_ONCE, type DepartureOutcome, type LeavingPerson } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { saidWords } from "./departures.format";
import type { Leaving } from "./leaving";

const STAY = (): void => undefined;

/**
 * Says of people of one household that they left or never came, or takes that back (D-424); `onDone` closes the sheet it
 * was said from.
 *
 *   const { say, isPending } = useDeparted(projectId);
 *   say(leaving, leaving.here, "left");
 */
export function useDeparted(projectId: string, onDone: () => void = STAY) {
  const departed = useSayDeparted(projectId);
  const send = useSheetChange(onDone);
  const say = (
    { home }: Leaving,
    people: readonly LeavingPerson[],
    outcome: DepartureOutcome | null,
  ): void => {
    if (departed.isPending || people.length === 0) return;
    const guestIds = people.slice(0, LEFT_AT_ONCE).map(({ guestId }) => guestId);
    const counts = { count: guestIds.length, of: home.people.length };
    send(departed, { guestIds, outcome }, () => ({
      title: saidWords(home.household.name, outcome, counts),
      tone: "success",
    }));
  };
  return { say, isPending: departed.isPending };
}
