import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  erasedGuest,
  foundGuests,
  GUEST_DATA_SEARCH_MIN,
  guestDataFile,
  type ErasedGuest,
  type EraseGuestRequest,
  type FoundGuest,
  type FoundGuests,
  type GuestDataFile,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { GUESTS_QUERY_KEY } from "./guest-keys";
import { WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * What AMPM holds of a guest who asks about it (AC-27.2, D-394), for the Super Admin alone. Nothing of it stays in the
 * app once its page is left.
 */

const GUEST_DATA_PATH = "/guests-admin/data";
const GUEST_DATA_QUERY_KEY = ["guests-admin", "data"] as const;

type Whose = Pick<FoundGuest, "id" | "wedding">;

const pathOf = ({ id, wedding }: Whose): string =>
  `${GUEST_DATA_PATH}/weddings/${wedding.id}/guests/${id}`;

/**
 * Whoever AMPM holds by a name, a number or an address, on any wedding, taken off its list or not. Nothing is asked before
 * the first two letters.
 *
 *   const found = useFoundGuests(words);
 */
export function useFoundGuests(words: string) {
  const api = useApiClient();
  const search = words.trim();
  return useQuery<FoundGuests>({
    queryKey: [...GUEST_DATA_QUERY_KEY, { search }],
    queryFn: ({ signal }) =>
      api.get(
        `${GUEST_DATA_PATH}/guests?${new URLSearchParams({ search }).toString()}`,
        foundGuests,
        signal,
      ),
    enabled: search.length >= GUEST_DATA_SEARCH_MIN,
    gcTime: 0,
  });
}

/** Take all that is held of one guest, a PDF in base64; the server keeps that it was taken. */
export function useTakeGuestData() {
  const api = useApiClient();
  return useMutation<GuestDataFile, Error, Whose>({
    mutationFn: (guest) =>
      api.request(`${pathOf(guest)}/held`, { method: "POST", schema: guestDataFile }),
    gcTime: 0,
  });
}

export interface GuestErasing extends EraseGuestRequest {
  readonly guest: Whose;
}

/**
 * Erase one guest for good. Whatever was read of any wedding may have shown them, so all of it is read again.
 *
 *   const erase = useEraseGuest();
 *   erase.mutate({ guest, askedBy: "guest" });
 */
export function useEraseGuest() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ErasedGuest, Error, GuestErasing>({
    mutationFn: ({ guest, askedBy }) =>
      api.request(`${pathOf(guest)}/erase`, {
        method: "POST",
        body: { askedBy },
        schema: erasedGuest,
      }),
    onSettled: () => {
      for (const queryKey of [GUEST_DATA_QUERY_KEY, GUESTS_QUERY_KEY, WEDDINGS_QUERY_KEY]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
    gcTime: 0,
  });
}
