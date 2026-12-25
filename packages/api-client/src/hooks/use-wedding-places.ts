import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  weddingPlaces,
  type ExternalVenueCreateInput,
  type ExternalVenueUpdateInput,
  type WeddingHotelAddInput,
  type WeddingHotelUpdateRequest,
  type WeddingPlaces,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { readTasksAgain } from "./use-tasks";
import { functionsKey } from "./use-wedding-functions";
import { roomBlocksKey, roomingKey, WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * Where a wedding happens (TW-33, D-311): its hotels, and the venues outside them. Each write answers with
 * the places as they then stand. One that is refused has them read again, since someone else may have
 * changed them first.
 */

const placesKey = (projectId: string) => [...WEDDINGS_QUERY_KEY, projectId, "places"] as const;

/**
 * A wedding's hotels, the main one first, and its other venues. A contact is missing, not null, for a
 * role that may not read it.
 *
 *   const places = useWeddingPlaces(wedding.id, { enabled: canRead });
 */
export function useWeddingPlaces(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingPlaces>({
    queryKey: placesKey(projectId),
    queryFn: ({ signal }) => api.get(`${WEDDINGS_PATH}/${projectId}/places`, weddingPlaces, signal),
    enabled,
  });
}

interface PlaceWrite {
  readonly method: "POST" | "PATCH" | "DELETE";
  /** Under the wedding's own address: `hotels`, `venues/<id>`. */
  readonly path: string;
  readonly body?: object;
}

/** One write to a wedding's places, put on the page as it is answered. */
function usePlaceWrite<Given>(projectId: string, write: (given: Given) => PlaceWrite) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingPlaces, Error, Given>({
    mutationFn: (given) => {
      const { path, ...sent } = write(given);
      return api.request(`${WEDDINGS_PATH}/${projectId}/${path}`, {
        ...sent,
        schema: weddingPlaces,
      });
    },
    onSuccess: (places) => {
      queryClient.setQueryData(placesKey(projectId), places);
      // The wedding itself names its main hotel, and takes that hotel's place while it has none.
      const wedding = [...WEDDINGS_QUERY_KEY, projectId];
      void queryClient.invalidateQueries({ queryKey: wedding, exact: true });
      void queryClient.invalidateQueries({ queryKey: [...WEDDINGS_QUERY_KEY, "list"] });
      // And a function can be held at one of these places, and says its name.
      void queryClient.invalidateQueries({ queryKey: functionsKey(projectId) });
      // As rooms are held at them, which lists their hotels.
      void queryClient.invalidateQueries({ queryKey: roomBlocksKey(projectId) });
      void queryClient.invalidateQueries({ queryKey: roomingKey(projectId) });
      // Another main hotel has those it touches look again (D-327).
      readTasksAgain(queryClient);
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: placesKey(projectId) }),
  });
}

/** What a change names: the hotel's or the venue's place on this wedding, never the hotel's own id. */
interface PlaceChange<Body> {
  readonly placeId: string;
  readonly body: Body;
}

/**
 * Put a hotel on a wedding. A new main hotel leaves the earlier one there, for extra rooms.
 *
 *   const add = useAddWeddingHotel(wedding.id);
 *   add.mutate({ hotelId, role: "primary" });
 */
export function useAddWeddingHotel(projectId: string) {
  return usePlaceWrite<WeddingHotelAddInput>(projectId, (body) => ({
    method: "POST",
    path: "hotels",
    body,
  }));
}

/** Change what a hotel is to a wedding, or the team's notes on it. */
export function useUpdateWeddingHotel(projectId: string) {
  return usePlaceWrite<PlaceChange<WeddingHotelUpdateRequest>>(projectId, ({ placeId, body }) => ({
    method: "PATCH",
    path: `hotels/${placeId}`,
    body,
  }));
}

/** Take a hotel off a wedding; its family no longer reaches it through that wedding. */
export function useRemoveWeddingHotel(projectId: string) {
  return usePlaceWrite<string>(projectId, (placeId) => ({
    method: "DELETE",
    path: `hotels/${placeId}`,
  }));
}

/** Add a venue outside the wedding's hotels: only its name must be given. */
export function useAddWeddingVenue(projectId: string) {
  return usePlaceWrite<ExternalVenueCreateInput>(projectId, (body) => ({
    method: "POST",
    path: "venues",
    body,
  }));
}

/** Change a venue's details: only what is sent. */
export function useUpdateWeddingVenue(projectId: string) {
  return usePlaceWrite<PlaceChange<ExternalVenueUpdateInput>>(projectId, ({ placeId, body }) => ({
    method: "PATCH",
    path: `venues/${placeId}`,
    body,
  }));
}

/** Take a venue off a wedding. */
export function useRemoveWeddingVenue(projectId: string) {
  return usePlaceWrite<string>(projectId, (placeId) => ({
    method: "DELETE",
    path: `venues/${placeId}`,
  }));
}
