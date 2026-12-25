import { useQuery } from "@tanstack/react-query";
import {
  clientHouseholdRooms,
  clientRooms,
  type ClientHouseholdRooms,
  type ClientRooms,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { clientGuestsKey } from "./use-client-guests";

/*
 * Where a wedding's guests sleep, as its own family reads it (CP-31, CP-32, D-385): how many rooms are given out, and
 * where each household sleeps. Read only, and beside the guests it is of.
 */

const roomsKey = (projectId: string) => [...clientGuestsKey(projectId), "rooms"] as const;
const roomsPath = (projectId: string): string => `/projects/weddings/${projectId}/rooms`;

/** How many rooms there are and who is in them; `numbers` is null while AMPM has not shown the guests yet. */
export function useClientRooms(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<ClientRooms>({
    queryKey: roomsKey(projectId),
    queryFn: ({ signal }) => api.get(roomsPath(projectId), clientRooms, signal),
    enabled: enabled && projectId !== "",
    staleTime: 0,
  });
}

/** Where one household sleeps. Asks nothing while none is open. */
export function useClientHouseholdRooms(projectId: string, householdId: string | null) {
  const api = useApiClient();
  return useQuery<ClientHouseholdRooms>({
    queryKey: [...roomsKey(projectId), householdId],
    queryFn: ({ signal }) =>
      api.get(`${roomsPath(projectId)}/households/${householdId}`, clientHouseholdRooms, signal),
    enabled: projectId !== "" && householdId !== null,
    staleTime: 0,
  });
}
