import { useMutation, useQuery } from "@tanstack/react-query";
import {
  guestHeadcount,
  headcountNeeds,
  household,
  householdReplies,
  type GuestHeadcount,
  type HeadcountNeeds,
  type Household,
  type HouseholdReplies,
  type HouseholdReplyRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { householdsKey, householdsPath, useReadGuestsAgain, weddingGuestsPath } from "./guest-keys";

/*
 * How many come to each function, and what each household answered (TW-51, TW-52, D-359). Every number hangs under the
 * wedding's households, so whatever changes one of them has the numbers read again.
 */

interface PartOptions {
  readonly enabled?: boolean;
}

/** How many come to each function of a wedding: the same numbers for every page that shows one. */
export function useGuestHeadcount(projectId: string, { enabled = true }: PartOptions = {}) {
  const api = useApiClient();
  return useQuery<GuestHeadcount>({
    queryKey: [...householdsKey(projectId), "headcount"],
    queryFn: ({ signal }) =>
      api.get(`${weddingGuestsPath(projectId)}/headcount`, guestHeadcount, signal),
    enabled,
  });
}

/** What those who come are allergic to or need. Asked only for whoever reads what guests need. */
export function useHeadcountNeeds(projectId: string, { enabled = true }: PartOptions = {}) {
  const api = useApiClient();
  return useQuery<HeadcountNeeds>({
    queryKey: [...householdsKey(projectId), "headcount", "needs"],
    queryFn: ({ signal }) =>
      api.get(`${weddingGuestsPath(projectId)}/headcount/needs`, headcountNeeds, signal),
    enabled,
  });
}

const repliesPath = (projectId: string, householdId: string): string =>
  `${householdsPath(projectId)}/${householdId}/replies`;

/** Each time a household answered, the last first. */
export function useHouseholdReplies(
  projectId: string,
  householdId: string,
  { enabled = true }: PartOptions = {},
) {
  const api = useApiClient();
  return useQuery<HouseholdReplies>({
    queryKey: [...householdsKey(projectId), householdId, "replies"],
    queryFn: ({ signal }) => api.get(repliesPath(projectId, householdId), householdReplies, signal),
    enabled,
  });
}

/** Writes down what a household told the team: only the answers they gave. */
export function useWriteReply(projectId: string, householdId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<Household, Error, HouseholdReplyRequest>({
    mutationFn: (body) =>
      api.request(repliesPath(projectId, householdId), { method: "POST", body, schema: household }),
    onSettled: readAgain,
  });
}
