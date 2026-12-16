import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  HOTEL_INTAKE_SEARCH_MIN,
  hotelIntakeContributor,
  hotelIntakeContributorExport,
  hotelIntakeContributorMasked,
  hotelIntakeContributorPage,
  type HotelIntakeContributor,
  type HotelIntakeContributorCorrectionInput,
  type HotelIntakeContributorExport,
  type HotelIntakeContributorMask,
  type HotelIntakeContributorMasked,
  type HotelIntakeContributorPage,
} from "@ampm/core";

import { useApiClient } from "../provider";

/*
 * The Super Admin's contributor tool (Slice 14c, D-201): find, export, correct and mask the people who
 * filled in hotel information forms (`admin.hotel_form_contributors.*`). Every answer holds personal
 * details, so none is kept once its screen lets go (`gcTime: 0`).
 */

/** The key every contributor read sits under; a correction or a mask refreshes them all. */
export const HOTEL_INTAKE_CONTRIBUTORS_QUERY_KEY = ["hotel-intake", "contributors"] as const;

const path = (id: string, rest = "") =>
  `/admin/hotel-intake/contributors/${encodeURIComponent(id)}${rest}`;

/**
 * Contributors whose name or mobile holds the search (`GET /admin/hotel-intake/contributors`), newest
 * first; nothing is asked below two characters. Pass the typed value after a debounce.
 *
 *   const found = useHotelIntakeContributors(debouncedSearch);
 */
export function useHotelIntakeContributors(search: string) {
  const api = useApiClient();
  const q = search.trim();
  const ready = q.length >= HOTEL_INTAKE_SEARCH_MIN;
  return useQuery<HotelIntakeContributorPage>({
    queryKey: [...HOTEL_INTAKE_CONTRIBUTORS_QUERY_KEY, { q }],
    queryFn: ({ signal }) =>
      api.get(
        `/admin/hotel-intake/contributors?${new URLSearchParams({ q }).toString()}`,
        hotelIntakeContributorPage,
        signal,
      ),
    enabled: ready,
    gcTime: 0,
  });
}

/**
 * Everything AMPM holds about one contributor (`GET …/contributors/:id/export`), audited as an export;
 * asked for on demand, so it is a mutation.
 *
 * @example
 * exportIt.mutate(id, { onSuccess: (data) => save(JSON.stringify(data, null, 2)) });
 */
export function useExportHotelIntakeContributor() {
  const api = useApiClient();
  return useMutation<HotelIntakeContributorExport, Error, string>({
    mutationFn: (id) => api.get(path(id, "/export"), hotelIntakeContributorExport),
    gcTime: 0,
  });
}

/**
 * Correct a contributor's name, designation or mobile (`PATCH …/contributors/:id`); 409 once masked or
 * when another person of the request has that mobile.
 *
 * @example
 * correct.mutate({ id, body: { designation: "Director of Sales" } });
 */
export function useCorrectHotelIntakeContributor() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<
    HotelIntakeContributor,
    Error,
    { readonly id: string; readonly body: HotelIntakeContributorCorrectionInput }
  >({
    mutationFn: ({ id, body }) =>
      api.request(path(id), { method: "PATCH", body, schema: hotelIntakeContributor }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: HOTEL_INTAKE_CONTRIBUTORS_QUERY_KEY }),
    gcTime: 0,
  });
}

/**
 * Mask a contributor (`POST …/contributors/:id/mask`): their details emptied, their codes' and consents'
 * addresses cleared, their name and mobile taken out of the change log, and their sessions ended. Cannot
 * be undone; 409 when already masked.
 *
 * @example
 * mask.mutate({ id, body: { reason: "Asked to be removed by email" } });
 */
export function useMaskHotelIntakeContributor() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<
    HotelIntakeContributorMasked,
    Error,
    { readonly id: string; readonly body: HotelIntakeContributorMask }
  >({
    mutationFn: ({ id, body }) =>
      api.request(path(id, "/mask"), {
        method: "POST",
        body,
        schema: hotelIntakeContributorMasked,
      }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: HOTEL_INTAKE_CONTRIBUTORS_QUERY_KEY }),
    gcTime: 0,
  });
}
