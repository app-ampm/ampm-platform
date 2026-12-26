import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  weddingLostProperty,
  type LostItemAddRequest,
  type LostItemMoveRequest,
  type LostItemUpdateRequest,
  type WeddingLostProperty,
} from "@ampm/core";

import type { ApiClient } from "../client";
import { bodyOf, type TakenPicture } from "../picture-bytes";
import { useApiClient } from "../provider";
import type { LiveReadOptions } from "./use-travel";
import { lostPropertyKey, WEDDINGS_PATH } from "./wedding-keys";

/* What was found at a wedding, and who took it back (TW-45, D-425). It needs a signal: nothing is kept on a phone. */

const path = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/lost-property`;

/**
 * Everything that was found: what waits first, then what was given back or went elsewhere.
 *
 *   const { data } = useLostProperty(wedding.id);
 */
export function useLostProperty(projectId: string, { enabled = true }: LiveReadOptions = {}) {
  const api = useApiClient();
  return useQuery<WeddingLostProperty>({
    queryKey: lostPropertyKey(projectId),
    queryFn: ({ signal }) => api.get(path(projectId), weddingLostProperty, signal),
    enabled,
  });
}

/** Every change answers with the whole page as it then stands. */
function useLostChange<Given>(
  projectId: string,
  send: (api: ApiClient, given: Given) => Promise<WeddingLostProperty>,
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = lostPropertyKey(projectId);
  return useMutation<WeddingLostProperty, Error, Given>({
    mutationFn: (given) => send(api, given),
    onSuccess: (all) => queryClient.setQueryData(queryKey, all),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

const schema = weddingLostProperty;

/** Write down something that was found. */
export const useAddLostItem = (projectId: string) =>
  useLostChange<LostItemAddRequest>(projectId, (api, body) =>
    api.request(path(projectId), { method: "POST", body, schema }),
  );

export interface LostItemChange {
  readonly itemId: string;
  readonly change: LostItemUpdateRequest;
}

export const useChangeLostItem = (projectId: string) =>
  useLostChange<LostItemChange>(projectId, (api, { itemId, change }) =>
    api.request(`${path(projectId)}/${itemId}`, { method: "PATCH", body: change, schema }),
  );

export interface LostItemMove {
  readonly itemId: string;
  readonly move: LostItemMoveRequest;
}

/**
 * It is somebody's, was given back or went elsewhere; or one of these is taken back.
 *
 *   move.mutate({ itemId, move: { version, status: "returned", owner: { guestId } } });
 */
export const useMoveLostItem = (projectId: string) =>
  useLostChange<LostItemMove>(projectId, (api, { itemId, move }) =>
    api.request(`${path(projectId)}/${itemId}/status`, { method: "PUT", body: move, schema }),
  );

export interface LostItemPhotoAt {
  readonly itemId: string;
  readonly photoId: string;
}

export interface AddLostItemPhoto extends LostItemPhotoAt {
  readonly picture: TakenPicture;
}

const photoPath = (projectId: string, { itemId, photoId }: LostItemPhotoAt): string =>
  `${path(projectId)}/${itemId}/photos/${photoId}`;

export const useAddLostItemPhoto = (projectId: string) =>
  useLostChange<AddLostItemPhoto>(projectId, (api, { picture, ...at }) =>
    api.upload(photoPath(projectId, at), {
      body: bodyOf(picture),
      contentType: "application/octet-stream",
      schema,
    }),
  );

export const useRemoveLostItemPhoto = (projectId: string) =>
  useLostChange<LostItemPhotoAt>(projectId, (api, at) =>
    api.request(photoPath(projectId, at), { method: "DELETE", schema }),
  );
