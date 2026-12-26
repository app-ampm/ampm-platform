import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  arrivalsDay,
  homesWithoutTravelPage,
  householdTravel,
  journeysChanged,
  weddingTravel,
  type ArrivalsDay,
  type HomesWithoutTravelInput,
  type HomesWithoutTravelPage,
  type HomeWithoutTravel,
  type HouseholdTravel,
  type JourneyAddInput,
  type JourneyArrivedRequest,
  type JourneyLateRequest,
  type JourneysChanged,
  type JourneyUpdateInput,
  type NewPhoneChange,
  type TravelDirection,
  type WeddingTravel,
} from "@ampm/core";

import type { ThroughPhone } from "../client";
import { useApiClient } from "../provider";
import { isThroughPhone, throughPhone } from "../through-phone";
import { useCursorPages, type CursorListOptions } from "./use-cursor-list";
import { arrivalsKey, departuresKey, roomingKey, travelKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * How a wedding's guests come and go home (TW-56, D-386), and who of them is here (D-390). A write moves people between journeys and changes who has not
 * said how they come, so everything of the wedding's travel is read again after one.
 */

const travelPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/travel`;

interface ReadOptions {
  readonly enabled?: boolean | undefined;
}

export interface LiveReadOptions extends ReadOptions {
  /** Asks again this often, in milliseconds, for a page that is watched on the day itself. */
  readonly refetchInterval?: number | undefined;
}

const allKey = (projectId: string) => [...travelKey(projectId), "all"] as const;

/** Every journey that stands, the soonest first, and how many of those who come have not said how. */
export function useWeddingTravel(
  projectId: string,
  { enabled = true, refetchInterval }: LiveReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<WeddingTravel>({
    queryKey: allKey(projectId),
    queryFn: ({ signal }) => api.get(travelPath(projectId), weddingTravel, signal),
    enabled,
    refetchInterval: refetchInterval ?? false,
  });
}

/**
 * Whom to ring of each home that comes on one day, and where they sleep; each only for whoever may read it.
 *
 *   const { data } = useArrivalsDay(projectId, "2027-02-12", { refetchInterval: 60_000 });
 */
export function useArrivalsDay(
  projectId: string,
  date: string,
  { enabled = true, refetchInterval }: LiveReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<ArrivalsDay>({
    queryKey: [...arrivalsKey(projectId), date],
    queryFn: ({ signal }) =>
      api.get(`${travelPath(projectId)}/arrivals?date=${date}`, arrivalsDay, signal),
    enabled,
    refetchInterval: refetchInterval ?? false,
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

function useTravelWrite<Given>(
  projectId: string,
  write: (given: Given) => TravelWrite,
  /** The same as a phone's list has it (D-413). */
  asChange: (given: Given) => NewPhoneChange | null = () => null,
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<JourneysChanged | ThroughPhone, Error, Given>({
    mutationFn: async (given) => {
      const onPhone = await throughPhone(api, () => asChange(given));
      if (onPhone) return onPhone;
      const { path, ...sent } = write(given);
      return api.request(`${travelPath(projectId)}${path}`, { ...sent, schema: journeysChanged });
    },
    // At once, before all of it is read again: somebody who marks a busload as here sees each go as it is pressed.
    onSuccess: (answer) => {
      if (isThroughPhone(answer)) return;
      const { journeys } = answer;
      const changed = new Map(journeys.map((journey) => [journey.id, journey]));
      queryClient.setQueryData<WeddingTravel>(allKey(projectId), (old) => {
        const now = old?.journeys.map((each) => changed.get(each.id) ?? each) ?? [];
        return old && { ...old, journeys: now.filter(({ status }) => status === "planned") };
      });
    },
    onSettled: () => {
      const queryKey = travelKey(projectId);
      // One that is not on screen is dropped, for a form starts from what it is told first.
      queryClient.removeQueries({ queryKey: [...queryKey, "homes"], type: "inactive" });
      void queryClient.invalidateQueries({ queryKey });
      // The rooming board says who comes before their room starts, and a journey home on which day they leave.
      void queryClient.invalidateQueries({ queryKey: roomingKey(projectId) });
      void queryClient.invalidateQueries({ queryKey: departuresKey(projectId) });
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

export interface JourneyArrived extends JourneyArrivedRequest {
  readonly journeyId: string;
}

/**
 * Say that those on it are here, or that this was pressed by mistake; without a signal too, on a phone that keeps the
 * wedding (D-413).
 */
export const useMarkArrived = (projectId: string) =>
  useTravelWrite<JourneyArrived>(
    projectId,
    ({ journeyId, ...body }) => ({ method: "POST", path: `/${journeyId}/arrived`, body }),
    ({ journeyId: recordId, ...body }) => ({ kind: "arrival_mark", projectId, recordId, body }),
  );

export interface JourneyLate extends JourneyLateRequest {
  readonly journeyId: string;
}

/** Say when a flight or a train is expected now, for every household on it; null for on time after all. */
export const useTellLate = (projectId: string) =>
  useTravelWrite<JourneyLate>(projectId, ({ journeyId, ...body }) => ({
    method: "POST",
    path: `/${journeyId}/late`,
    body,
  }));
