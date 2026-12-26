import type { NewPhoneChange } from "@ampm/core";

import type { ApiClient, ThroughPhone } from "./client";

/* What the hooks of a wedding's day ask of the client (D-413); the phone's own side is `day-lane.ts`, which no browser loads. */

/**
 * Sends a change through the phone's own list where there is one. Null means that there isn't, so the caller sends it
 * itself; `made` is only asked for on a phone, and says null for what isn't a change for the list.
 *
 * @example
 * mutationFn: async (given) => (await throughPhone(api, () => markOf(given))) ?? api.request(path, sent),
 */
export async function throughPhone(
  { change }: ApiClient,
  made: () => NewPhoneChange | null,
): Promise<ThroughPhone | null> {
  const wanted = change ? made() : null;
  return change && wanted ? change(wanted) : null;
}

/**
 * Whether a change went through the phone's list, so that what it answers isn't AMPM's.
 *
 * @example
 * onSuccess: (answer) => { if (!isThroughPhone(answer)) queryClient.setQueryData(key, answer); }
 */
export const isThroughPhone = (answer: unknown): answer is ThroughPhone =>
  typeof answer === "object" && answer !== null && "isWaiting" in answer;
