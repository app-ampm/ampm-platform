import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  rateCardDuplicateResponse,
  rateCardView,
  type RateCardDuplicateRequest,
  type RateCardDuplicateResponse,
  type RateCardView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { rateCardsQueryKey } from "./use-hotel-rates";

/*
 * A rate card's season (TW-23, D-236), HT and SA: retire a card at the end of its season (it leaves the
 * client page and becomes read-only) or duplicate it into a new draft for the next. Both refresh the
 * hotel's rate cards.
 */

function useRefresh(hotelId: string): () => void {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: rateCardsQueryKey(hotelId) });
}

/**
 * Retire a rate card (`POST …/rate-cards/:cardId/retire`).
 *
 *   const retire = useRetireRateCard(hotelId);
 *   retire.mutate(card.id);
 */
export function useRetireRateCard(hotelId: string) {
  const api = useApiClient();
  const refresh = useRefresh(hotelId);
  return useMutation<RateCardView, Error, string>({
    mutationFn: (cardId) =>
      api.request(`/hotels-admin/hotels/${hotelId}/rate-cards/${cardId}/retire`, {
        method: "POST",
        schema: rateCardView,
      }),
    onSuccess: refresh,
  });
}

/**
 * Copy a rate card and its live items into a new draft (`POST …/rate-cards/:cardId/duplicate`); the
 * response says how many items were left behind because their room or venue was removed.
 *
 *   duplicate.mutate({ cardId, body: { name: "Season 2027-28", validFrom, validTo } });
 */
export function useDuplicateRateCard(hotelId: string) {
  const api = useApiClient();
  const refresh = useRefresh(hotelId);
  return useMutation<
    RateCardDuplicateResponse,
    Error,
    { readonly cardId: string; readonly body: RateCardDuplicateRequest }
  >({
    mutationFn: ({ cardId, body }) =>
      api.request(`/hotels-admin/hotels/${hotelId}/rate-cards/${cardId}/duplicate`, {
        method: "POST",
        body,
        schema: rateCardDuplicateResponse,
      }),
    onSuccess: refresh,
  });
}
