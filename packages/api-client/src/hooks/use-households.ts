import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  household,
  householdOptions,
  householdRemovedResponse,
  type GuestCreateInput,
  type GuestUpdateInput,
  type Household,
  type HouseholdCreateInput,
  type HouseholdOptions,
  type HouseholdRemovedResponse,
  type HouseholdUpdateInput,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { householdsKey, householdsPath, useReadGuestsAgain, weddingGuestsPath } from "./guest-keys";

/*
 * A wedding's households and the people in them (TW-51, D-354). What few people read of a guest has hooks of its own
 * (`use-guest-private`).
 */

interface ReadOptions {
  readonly enabled?: boolean;
}

/** What a household's form offers: AMPM's guest groups, the family's people, the wedding's functions. */
export function useHouseholdOptions(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<HouseholdOptions>({
    queryKey: [...householdsKey(projectId), "options"],
    queryFn: ({ signal }) =>
      api.get(`${householdsPath(projectId)}/options`, householdOptions, signal),
    enabled,
  });
}

/** One household and its people, the main contact first. */
export function useHousehold(projectId: string, householdId: string) {
  const api = useApiClient();
  return useQuery<Household>({
    queryKey: [...householdsKey(projectId), householdId],
    queryFn: ({ signal }) =>
      api.get(`${householdsPath(projectId)}/${householdId}`, household, signal),
  });
}

/** Put a household on the list with its people; the first of them is its main contact. */
export function useCreateHousehold(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<Household, Error, HouseholdCreateInput>({
    mutationFn: (body) =>
      api.request(householdsPath(projectId), { method: "POST", body, schema: household }),
    onSettled: readAgain,
  });
}

/** Change the household itself; its people are changed one by one. */
export function useUpdateHousehold(projectId: string, householdId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<Household, Error, HouseholdUpdateInput>({
    mutationFn: (body) =>
      api.request(`${householdsPath(projectId)}/${householdId}`, {
        method: "PATCH",
        body,
        schema: household,
      }),
    onSettled: readAgain,
  });
}

/** Take a household off the list. What was kept of it is forgotten first, since it answers 404 from now on. */
export function useRemoveHousehold(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<HouseholdRemovedResponse, Error, string>({
    mutationFn: (householdId) =>
      api.request(`${householdsPath(projectId)}/${householdId}`, {
        method: "DELETE",
        schema: householdRemovedResponse,
      }),
    onSuccess: (_, householdId) => {
      queryClient.removeQueries({ queryKey: [...householdsKey(projectId), householdId] });
      readAgain();
    },
  });
}

export function useAddGuest(projectId: string, householdId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<Household, Error, GuestCreateInput>({
    mutationFn: (body) =>
      api.request(`${householdsPath(projectId)}/${householdId}/guests`, {
        method: "POST",
        body,
        schema: household,
      }),
    onSettled: readAgain,
  });
}

/** What changes of one person. `isPrimary` makes them the household's main contact. */
export interface GuestChange {
  readonly guestId: string;
  readonly body: GuestUpdateInput;
}

export function useUpdateGuest(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<Household, Error, GuestChange>({
    mutationFn: ({ guestId, body }) =>
      api.request(`${weddingGuestsPath(projectId)}/${guestId}`, {
        method: "PATCH",
        body,
        schema: household,
      }),
    onSettled: readAgain,
  });
}

/** Take one person off. The last one of a household cannot be: the household is taken off instead. */
export function useRemoveGuest(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<Household, Error, string>({
    mutationFn: (guestId) =>
      api.request(`${weddingGuestsPath(projectId)}/${guestId}`, {
        method: "DELETE",
        schema: household,
      }),
    onSettled: readAgain,
  });
}
