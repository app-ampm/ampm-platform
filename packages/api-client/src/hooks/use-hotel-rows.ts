import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  hotelRowRetired,
  mediaAssetView,
  type HotelRowKind,
  type HotelRowRetired,
  type MediaAssetView,
  type MediaSubjectUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { hotelMediaQueryKey } from "./use-hotel-media";
import { staffHotelQueryKey } from "./use-staff-hotels";

/*
 * A hotel's rows after a form merge (D-200): Retire a room or venue it no longer offers, and name the
 * purpose and row of one of its photos. Staff-gated server-side (`hotels.room_categories_venues.delete`,
 * `hotels.hotel_media_rights_status.update`); a row live rate cards still price answers 409 with the
 * count, passed on as the AppError.
 */

/** A row to retire: a room category or a venue, by id. */
export interface RetireHotelRowInput {
  readonly kind: HotelRowKind;
  readonly id: string;
}

const ROW_PATH = { room: "rooms", venue: "venues" } as const;

/**
 * Retire a room or venue (`POST /hotels-admin/hotels/:id/rooms|venues/:rowId/retire`); refreshes the
 * hotel's detail and its photos, whose row may have been it.
 *
 * @example
 * const retire = useRetireHotelRow(hotelId);
 * retire.mutate({ kind: "venue", id: venueId });
 */
export function useRetireHotelRow(hotelId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelRowRetired, Error, RetireHotelRowInput>({
    mutationFn: (row) =>
      api.request(`/hotels-admin/hotels/${hotelId}/${ROW_PATH[row.kind]}/${row.id}/retire`, {
        method: "POST",
        schema: hotelRowRetired,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: staffHotelQueryKey(hotelId) });
      void queryClient.invalidateQueries({ queryKey: hotelMediaQueryKey(hotelId) });
    },
  });
}

/** A photo and the purpose and row to give it. */
export interface PhotoSubjectInput {
  readonly mediaId: string;
  readonly body: MediaSubjectUpdateRequest;
}

/**
 * Set a hotel photo's purpose and row (`PATCH /hotels-admin/hotels/:id/media/:mediaId/subject`);
 * refreshes the hotel's photos.
 *
 * @example
 * const subject = useSetPhotoSubject(hotelId);
 * subject.mutate({ mediaId, body: { purpose: "room", subjectType: "room", subjectId: roomId } });
 */
export function useSetPhotoSubject(hotelId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<MediaAssetView, Error, PhotoSubjectInput>({
    mutationFn: ({ mediaId, body }) =>
      api.request(`/hotels-admin/hotels/${hotelId}/media/${mediaId}/subject`, {
        method: "PATCH",
        body,
        schema: mediaAssetView,
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: hotelMediaQueryKey(hotelId) }),
  });
}
