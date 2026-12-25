import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  roomRates,
  weddingRoomBlocks,
  type RoomBlockCreateInput,
  type RoomBlockUpdateRequest,
  type RoomRateRequest,
  type RoomRates,
  type WeddingRoomBlocks,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { roomBlocksKey, roomingKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * The rooms a wedding's hotels hold for it (TW-55, D-382). Each write answers with all of them. What AMPM pays for one is
 * read and written on its own, by those who read AMPM's own costs (RESTRICTED-FINANCE).
 */

const blocksPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/room-blocks`;
const ratesKey = (projectId: string) => [...roomBlocksKey(projectId), "our-rates"] as const;

/** The rooms, by their first night, beside the wedding's hotels with the kinds each has. */
export function useRoomBlocks(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingRoomBlocks>({
    queryKey: roomBlocksKey(projectId),
    queryFn: ({ signal }) => api.get(blocksPath(projectId), weddingRoomBlocks, signal),
    enabled,
  });
}

interface BlockWrite {
  readonly method: "POST" | "PATCH";
  /** After the rooms' own address: nothing, or which ones. */
  readonly path: string;
  readonly body: object;
}

/** One write, put on the page as it is answered; a refused one has them read again. */
function useBlockWrite<Given>(projectId: string, write: (given: Given) => BlockWrite) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = roomBlocksKey(projectId);
  return useMutation<WeddingRoomBlocks, Error, Given>({
    mutationFn: (given) => {
      const { path, ...sent } = write(given);
      return api.request(`${blocksPath(projectId)}${path}`, { ...sent, schema: weddingRoomBlocks });
    },
    onSuccess: (blocks) => {
      queryClient.setQueryData(queryKey, blocks);
      // The rooming board says how many there may be.
      void queryClient.invalidateQueries({ queryKey: roomingKey(projectId) });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/** Have rooms held, or write down that a hotel holds them. */
export const useHoldRooms = (projectId: string) =>
  useBlockWrite<RoomBlockCreateInput>(projectId, (body) => ({ method: "POST", path: "", body }));

/** What changes of rooms that are there: `roomsGivenBack` is how many went back in all. */
export interface RoomBlockChange {
  readonly blockId: string;
  readonly change: RoomBlockUpdateRequest;
}

export const useChangeRooms = (projectId: string) =>
  useBlockWrite<RoomBlockChange>(projectId, ({ blockId, change }) => ({
    method: "PATCH",
    path: `/${blockId}`,
    body: change,
  }));

/** What AMPM pays a hotel for a room a night, where it was written down. Asked only for whoever reads AMPM's costs. */
export function useRoomRates(projectId: string, { enabled }: { readonly enabled: boolean }) {
  const api = useApiClient();
  return useQuery<RoomRates>({
    queryKey: ratesKey(projectId),
    queryFn: ({ signal }) => api.get(`${blocksPath(projectId)}/our-rates`, roomRates, signal),
    enabled,
  });
}

/** Which rooms AMPM's rate is of, and what it is; null takes it away. */
export interface RoomRateChange extends RoomRateRequest {
  readonly blockId: string;
}

export function useSetRoomRate(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = ratesKey(projectId);
  return useMutation<RoomRates, Error, RoomRateChange>({
    mutationFn: ({ blockId, ourRate }) =>
      api.request(`${blocksPath(projectId)}/${blockId}/our-rate`, {
        method: "PUT",
        body: { ourRate },
        schema: roomRates,
      }),
    onSuccess: (rates) => void queryClient.setQueryData(queryKey, rates),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}
