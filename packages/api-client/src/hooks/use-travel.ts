import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  homesWithoutTravelPage,
  householdTravel,
  journeysChanged,
  weddingTravel,
  type HomesWithoutTravelInput,
  type HomesWithoutTravelPage,
  type HomeWithoutTravel,
  type HouseholdTravel,
  type JourneyAddInput,
  type JourneysChanged,
  type JourneyUpdateInput,
  type TravelDirection,
  type WeddingTravel,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorPages, type CursorListOptions } from "./use-cursor-list";
import { travelKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * How a wedding's guests come and go home (TW-56, D-386). A write moves people between journeys and changes who has not
 * said how they come, so everything of the wedding's travel is read again after one.
 */

const travelPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/travel`;

interface ReadOptions {
  readonly enabled?: boolean | undefined;
}

/** Every journey that stands, the soonest first, and how many of those who come have not said how. */
export function useWeddingTravel(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<WeddingTravel>({
    queryKey: [...travelKey(projectId), "all"],
    queryFn: ({ signal }) => api.get(travelPath(projectId), weddingTravel, signal),
    enabled,
  });
}

/**
 * The homes that come and have not said how they do, or how they go home, by name.
 *
 *   const { items } = useHomesWithoutTravel(projectId, { direction: "arrival", search: "rao" });
 */
export function useHomesWithoutTravel(
  projectId: string,
  { direction, search }: { readonly direction: TravelDirection; readonly search?: string },
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  const wanted = { direction, ...(search ? { search } : {}) } satisfies HomesWithoutTravelInput;
  return useCursorPages<HomeWithoutTravel, HomesWithoutTravelPage>(
    [...travelKey(projectId), "waiting", wanted],
    (cursor, signal) => {
      const asked = new URLSearchParams({ ...wanted, ...(cursor ? { cursor } : {}) });
      const path = `${travelPath(projectId)}/waiting?${asked.toString()}`;
      return api.get(path, homesWithoutTravelPage, signal);
    },
    options,
  );
}

/** Everybody of one household, and the journeys they are on. */
export function useHouseholdTravel(
  projectId: string,
  householdId: string,
  { enabled = true }: ReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<HouseholdTravel>({
    queryKey: [...travelKey(projectId), "homes", householdId],
    queryFn: ({ signal }) =>
      api.get(`${travelPath(projectId)}/homes/${householdId}`, householdTravel, signal),
    enabled,
  });
}

interface TravelWrite {
  readonly method: "POST" | "PATCH";
  /** After the travel's own address: nothing, or which journey. */
  readonly path: string;
  readonly body?: object;
}

function useTravelWrite<Given>(projectId: string, write: (given: Given) => TravelWrite) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<JourneysChanged, Error, Given>({
    mutationFn: (given) => {
      const { path, ...sent } = write(given);
      return api.request(`${travelPath(projectId)}${path}`, { ...sent, schema: journeysChanged });
    },
    onSettled: () => {
      const queryKey = travelKey(projectId);
      // One that is not on screen is dropped, for a form starts from what it is told first.
      queryClient.removeQueries({ queryKey: [...queryKey, "homes"], type: "inactive" });
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** Write down how people of a household come or go home; they leave the journey they were on that way. */
export const useAddJourney = (projectId: string) =>
  useTravelWrite<JourneyAddInput>(projectId, (body) => ({ method: "POST", path: "", body }));

export interface JourneyChange {
  readonly journeyId: string;
  readonly change: JourneyUpdateInput;
}

export const useChangeJourney = (projectId: string) =>
  useTravelWrite<JourneyChange>(projectId, ({ journeyId, change }) => ({
    method: "PATCH",
    path: `/${journeyId}`,
    body: change,
  }));

/** Call one off, by its id: its people have then not said how they travel. */
export const useCancelJourney = (projectId: string) =>
  useTravelWrite<string>(projectId, (journeyId) => ({
    method: "POST",
    path: `/${journeyId}/cancel`,
  }));
