import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { PhoneStanding } from "../kept-answers";
import { useApiClient } from "../provider";

/** Read again whenever something waits, waits no more, or the signal comes or goes (`day-phone.ts`). */
export const STANDING_QUERY_KEY = ["on-this-phone"] as const;

/**
 * How the phone's own list stands: what waits for a signal, and what wasn't taken while nobody was looking (D-413). Null
 * in a browser, for a demo prospect, and until the phone knows whose it is.
 *
 * @example
 * const standing = usePhoneStanding();
 * standing?.waiting.length; // 3
 */
export function usePhoneStanding(): PhoneStanding | null {
  const { held } = useApiClient();
  const { data } = useQuery({
    queryKey: STANDING_QUERY_KEY,
    queryFn: () => held?.standing() ?? null,
    enabled: held !== undefined,
  });
  return data ?? null;
}

/**
 * Lets go of changes that weren't taken, once whoever made them has read why.
 *
 * @example
 * useSeenNotTaken().mutate([change.id]);
 */
export function useSeenNotTaken() {
  const { held } = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, readonly string[]>({
    mutationFn: async (ids) => held?.seen(ids),
    onSettled: () => queryClient.invalidateQueries({ queryKey: STANDING_QUERY_KEY }),
  });
}
