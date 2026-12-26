import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  errors,
  weddingIncidents,
  type IncidentPhotoSent,
  type WeddingIncidents,
} from "@ampm/core";

import type { ThroughPhone } from "../client";
import { bytesOf } from "../picture-bytes";
import { useApiClient } from "../provider";
import { isThroughPhone } from "../through-phone";
import { useMe } from "./use-me";
import { incidentsKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * The photos of an incident (TW-75, D-416). On a phone that keeps the wedding each one goes through the phone's own store,
 * with or without a signal; everywhere else it is sent at once.
 */

/** Which photo, of which incident. */
export interface PhotoAt {
  readonly projectId: string;
  readonly incidentId: string;
  readonly photoId: string;
}

/** Where one photo is sent, with what is said of it beside its bytes. */
export function incidentPhotoPath(
  { projectId, incidentId, photoId }: PhotoAt,
  said?: IncidentPhotoSent,
): string {
  const path = `${WEDDINGS_PATH}/${projectId}/incidents/${incidentId}/photos/${photoId}`;
  return said ? `${path}?${new URLSearchParams({ ...said }).toString()}` : path;
}

/** A photo somebody has just taken or picked: a file in a browser, a JPEG as text on a phone. */
export interface AddIncidentPhoto {
  readonly incidentId: string;
  /** A random UUID made for it, so that one that is sent twice is there once. */
  readonly photoId: string;
  readonly picture: { readonly file: BodyInit } | { readonly base64: string };
}

/**
 * Add a photo to an incident. On a phone it answers at once that it waits, for AMPM gets it in its own time.
 *
 *   const add = useAddIncidentPhoto(wedding.id);
 *   add.mutate({ incidentId, photoId: uuid.v4(), picture: { base64 } });
 */
export function useAddIncidentPhoto(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const madeBy = useMe().data?.principal.userId;
  const queryKey = incidentsKey(projectId);
  return useMutation<WeddingIncidents | ThroughPhone, Error, AddIncidentPhoto>({
    mutationFn: async ({ incidentId, photoId, picture }) => {
      if ("base64" in picture) {
        const onPhone = await api.photo?.({ projectId, incidentId, base64: picture.base64 });
        if (onPhone) return onPhone;
      }
      if (madeBy === undefined) throw errors.unauthenticated();
      const takenAt = new Date().toISOString();
      const path = incidentPhotoPath(
        { projectId, incidentId, photoId },
        { takenAt, sentAt: takenAt, madeBy },
      );
      const body = "file" in picture ? picture.file : bytesOf(picture.base64);
      const contentType = "application/octet-stream";
      return api.upload(path, { body, contentType, schema: weddingIncidents });
    },
    onSuccess: (incidents) => {
      if (!isThroughPhone(incidents)) queryClient.setQueryData(queryKey, incidents);
    },
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/** Take one off again: whoever took it, or whoever runs the wedding. */
export function useRemoveIncidentPhoto(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = incidentsKey(projectId);
  return useMutation<WeddingIncidents, Error, Omit<PhotoAt, "projectId">>({
    mutationFn: (photo) =>
      api.request(incidentPhotoPath({ projectId, ...photo }), {
        ...{ method: "DELETE", schema: weddingIncidents },
      }),
    onSuccess: (incidents) => queryClient.setQueryData(queryKey, incidents),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}
