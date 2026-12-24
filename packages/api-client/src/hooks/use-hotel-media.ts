import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  mediaAssetPage,
  mediaAssetView,
  mediaDownloadUrl,
  mediaRemovedResponse,
  type MediaAssetPage,
  type MediaAssetUpdateRequest,
  type MediaAssetView,
  type MediaDownloadUrl,
  type MediaRemovedResponse,
  type MediaVariant,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { addMedia, type AddMediaInput } from "./add-media";

/** The prefix of every hotel's media list, to refresh them all after a write that touched many hotels. */
export const HOTEL_MEDIA_QUERY_KEY = ["media", "hotel"] as const;

/** The query key for one hotel's media list. */
export function hotelMediaQueryKey(hotelId: string) {
  return [...HOTEL_MEDIA_QUERY_KEY, hotelId] as const;
}

/**
 * One hotel's media assets as staff see them (`GET /media?ownerType=hotel&ownerId=`,
 * `hotels.hotel_media_rights_status.read`): every photo with its scan state, visibility and rights,
 * cursor-paginated. Staff-only, gated server-side. Pass `enabled: false` while nothing needs them.
 */
export function useHotelMedia(
  hotelId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<MediaAssetPage>({
    queryKey: hotelMediaQueryKey(hotelId),
    queryFn: ({ signal }) =>
      api.get(`/media?ownerType=hotel&ownerId=${hotelId}`, mediaAssetPage, signal),
    enabled,
  });
}

export type AddHotelMediaInput = AddMediaInput;

/**
 * Add a photo or video to a hotel: register the asset (`POST /media`), then upload its raw bytes
 * (`POST /media/:id/upload`, octet-stream). The server sniffs the bytes fail-closed; an image also gets its
 * web/thumbnail derivatives while a video keeps only its original (feature 9.3c) — either way the result
 * carries the final `scanStatus`. Caption, visibility and rights may be set at creation, or left to the
 * server defaults (`internal` / `consent_required`) and changed later with {@link useUpdateMedia}; the GP-20
 * gate (client visibility needs cleared rights) is server-enforced either way. Refreshes the media list.
 */
export function useAddHotelMedia(hotelId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<MediaAssetView, Error, AddHotelMediaInput>({
    mutationFn: (input) =>
      addMedia(
        api,
        { path: "/media", owner: { ownerType: "hotel", ownerId: hotelId }, schema: mediaAssetView },
        input,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hotelMediaQueryKey(hotelId) });
    },
  });
}

/**
 * Change a photo's caption, order, visibility or rights (`PATCH /media/:id`,
 * `hotels.hotel_media_rights_status.update`). Setting visibility to client/demo/public needs a cleared
 * rights status (GP-20, server-enforced). Refreshes the hotel's media list.
 */
export function useUpdateMedia(hotelId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<
    MediaAssetView,
    Error,
    { readonly mediaId: string; readonly body: MediaAssetUpdateRequest }
  >({
    mutationFn: ({ mediaId, body }) =>
      api.request(`/media/${mediaId}`, { method: "PATCH", body, schema: mediaAssetView }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hotelMediaQueryKey(hotelId) });
    },
  });
}

/** Remove a photo from a hotel (`DELETE /media/:id`); the hotel's media list refreshes. */
export function useDeleteMedia(hotelId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<MediaRemovedResponse, Error, string>({
    mutationFn: (mediaId) =>
      api.request(`/media/${mediaId}`, { method: "DELETE", schema: mediaRemovedResponse }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hotelMediaQueryKey(hotelId) });
    },
  });
}

/**
 * A short-lived signed URL for one media rendition (`GET /media/:id/download-url?variant=`,
 * `hotels.hotel_media_rights_status.read`) — the staff gallery's preview source. Minted only for a
 * `clean` asset, so pass `enabled` false until the scan has passed.
 */
export function useMediaDownloadUrl(mediaId: string, variant: MediaVariant, enabled: boolean) {
  const api = useApiClient();
  return useQuery<MediaDownloadUrl>({
    queryKey: ["media", mediaId, "download-url", variant],
    enabled,
    queryFn: ({ signal }) =>
      api.get(`/media/${mediaId}/download-url?variant=${variant}`, mediaDownloadUrl, signal),
  });
}
