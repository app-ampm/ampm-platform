import { isFeatureOn, useClientGuests, useMe } from "@ampm/api-client";
import { GUESTS_FEATURE } from "@ampm/core";

/** Whether AMPM has the guests switched on: a family's Guests tab, and what it reads, are there only then (D-353). */
export function useHasGuests(): boolean {
  const me = useMe().data;
  return me !== undefined && isFeatureOn(me, GUESTS_FEATURE);
}

/**
 * How many come to one of the family's weddings, for its title and its page alike. It asks for nothing while guests are
 * switched off, and `isShown` is false until AMPM shows this wedding's.
 *
 *   const { numbers, isShown } = useShownGuests(wedding.id);
 */
export function useShownGuests(projectId: string) {
  const hasGuests = useHasGuests();
  const { data, isError, error, refetch } = useClientGuests(hasGuests ? projectId : "");
  const numbers = data?.numbers ?? undefined;
  return {
    numbers,
    isShown: numbers !== undefined && numbers.people.invited > 0,
    /** Nothing is there to show, and nothing is on its way. */
    isNotYet: !hasGuests || data !== undefined,
    error: isError ? error : null,
    refetch: () => void refetch(),
  };
}
