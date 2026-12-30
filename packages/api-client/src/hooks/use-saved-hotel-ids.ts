import { useMemo } from "react";
import { useQuery, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import {
  savedHotelIdsResponse,
  type SavedHotelIdsResponse,
  type SavedHotelPage,
  type SavedHotelView,
} from "@ampm/core";

import { withLines } from "../at-once";
import { useApiClient } from "../provider";
import { SAVED_HOTELS_QUERY_KEY } from "./use-saved-hotels";

export const SAVED_HOTEL_IDS_QUERY_KEY = ["hotels", "saved", "ids"] as const;

/**
 * The complete set of hotel ids on the account's shortlist (`GET /hotels/saved/ids`), for a reliable
 * per-card "saved" state (B12/B12b). Its key extends the shortlist's `["hotels","saved"]` prefix, so saving
 * or removing a hotel — which invalidates that prefix — refreshes this set too, with no extra invalidation.
 * Every heart on a page mounts this hook; they share the one query key, so the lookup is fetched once.
 */
export function useSavedHotelIds() {
  const api = useApiClient();
  const query = useQuery({
    queryKey: SAVED_HOTEL_IDS_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/hotels/saved/ids", savedHotelIdsResponse, signal),
  });
  const ids = useMemo(() => new Set(query.data?.ids), [query.data]);
  return { ids, isPending: query.isPending, isError: query.isError };
}

/** Shows a hotel as saved, or as no longer saved, on what the pages have read. */
export function showSaved(queries: QueryClient, hotelId: string, isSaved: boolean): void {
  queries.setQueryData<SavedHotelIdsResponse>(SAVED_HOTEL_IDS_QUERY_KEY, (old) => {
    if (!old) return undefined;
    const others = old.ids.filter((id) => id !== hotelId);
    return { ...old, ids: isSaved ? [...others, hotelId] : others };
  });
  if (isSaved) return;
  const isList = (key: readonly unknown[]) => key[2] !== "ids";
  queries.setQueriesData<InfiniteData<SavedHotelPage>>(
    { queryKey: SAVED_HOTELS_QUERY_KEY, predicate: ({ queryKey }) => isList(queryKey) },
    (old) =>
      old &&
      withLines<SavedHotelView, SavedHotelPage>(old, (saved) =>
        saved.hotel.id === hotelId ? null : saved,
      ),
  );
}
