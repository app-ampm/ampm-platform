import { useMutation, useQuery } from "@tanstack/react-query";
import {
  guestCall,
  guestCallFigures,
  guestCalls,
  homesToCallPage,
  type GuestCall,
  type GuestCallFigures,
  type GuestCallInput,
  type GuestCalls,
  type HomesToCallPage,
  type HomesToCallShow,
  type HomeToCall,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { guestCallsKey, householdsKey, householdsPath, useReadGuestsAgain } from "./guest-keys";
import { useCursorPages, type CursorListOptions } from "./use-cursor-list";
import { WEDDINGS_PATH } from "./wedding-keys";

/* Whom to call of a wedding's homes, and what came of each call (TW-53, D-375). */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/guest-calls`;
const callsOfPath = (projectId: string, householdId: string): string =>
  `${householdsPath(projectId)}/${householdId}/calls`;

/** A sitting's worth: the next ones come with a press. */
const HOMES_A_PAGE = "10";

interface ReadOptions {
  readonly enabled?: boolean | undefined;
}

/**
 * The homes to call in the order to call them; `first.counts` says how many each of the three lists has.
 *
 *   const { first, ...calls } = useHomesToCall(projectId, "now");
 */
export function useHomesToCall(
  projectId: string,
  show: HomesToCallShow,
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  return useCursorPages<HomeToCall, HomesToCallPage>(
    [...guestCallsKey(projectId), "list", show],
    (cursor, signal) => {
      const asked = new URLSearchParams({
        show,
        limit: HOMES_A_PAGE,
        ...(cursor ? { cursor } : {}),
      });
      return api.get(`${pathOf(projectId)}?${asked.toString()}`, homesToCallPage, signal);
    },
    options,
  );
}

/** How the homes of a wedding answer, over all of them. */
export function useGuestCallFigures(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<GuestCallFigures>({
    queryKey: [...guestCallsKey(projectId), "figures"],
    queryFn: ({ signal }) => api.get(`${pathOf(projectId)}/figures`, guestCallFigures, signal),
    enabled,
  });
}

/** Every call to one household, the last first. */
export function useHouseholdCalls(
  projectId: string,
  householdId: string,
  { enabled = true }: ReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<GuestCalls>({
    queryKey: [...householdsKey(projectId), householdId, "calls"],
    queryFn: ({ signal }) => api.get(callsOfPath(projectId, householdId), guestCalls, signal),
    enabled,
  });
}

/** Writes a call down, with who comes where they said so: the household, the headcount and the list are read again. */
export function useWriteCall(projectId: string, householdId: string) {
  const api = useApiClient();
  return useMutation<GuestCall, Error, GuestCallInput>({
    mutationFn: (body) =>
      api.request(callsOfPath(projectId, householdId), { method: "POST", body, schema: guestCall }),
    onSettled: useReadGuestsAgain(projectId),
  });
}
