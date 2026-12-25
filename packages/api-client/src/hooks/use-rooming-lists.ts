import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  roomingListFile,
  weddingRoomingLists,
  type GiveRoomingListRequest,
  type RoomingListFile,
  type WeddingRoomingLists,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { roomingKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * The list each hotel gets of who sleeps in its rooms (AC-30.4, D-385). It hangs under the rooming board, so whatever
 * changes a room has what the hotel no longer knows read again.
 */

const listsKey = (projectId: string) => [...roomingKey(projectId), "lists"] as const;
const listsPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/rooming-lists`;

/** Each hotel's list as it would be by now, beside those it got. Asked only for whoever may read them. */
export function useRoomingLists(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingRoomingLists>({
    queryKey: listsKey(projectId),
    queryFn: ({ signal }) => api.get(listsPath(projectId), weddingRoomingLists, signal),
    enabled,
  });
}

/** Take a hotel's list as an Excel file, in base64. The server keeps which rooms were on it, and who took it. */
export function useTakeRoomingList(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<RoomingListFile, Error, string>({
    mutationFn: (hotelId) =>
      api.request(listsPath(projectId), {
        method: "POST",
        body: { hotelId },
        schema: roomingListFile,
      }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: listsKey(projectId) }),
  });
}

export interface RoomingListGiven extends GiveRoomingListRequest {
  readonly listId: string;
}

/** Write down that the hotel has a list, and who there. */
export function useGiveRoomingList(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = listsKey(projectId);
  return useMutation<WeddingRoomingLists, Error, RoomingListGiven>({
    mutationFn: ({ listId, ...body }) =>
      api.request(`${listsPath(projectId)}/${listId}/given`, {
        method: "POST",
        body,
        schema: weddingRoomingLists,
      }),
    onSuccess: (lists) => void queryClient.setQueryData(queryKey, lists),
    onSettled: () => void queryClient.invalidateQueries({ queryKey }),
  });
}
