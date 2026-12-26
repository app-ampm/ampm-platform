import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  familyAfterwards,
  weddingFeedback,
  weddingGallery,
  type FamilyAfterwards,
  type FeedbackRequest,
  type GalleryRequest,
  type WeddingFeedback,
  type WeddingGallery,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";
import type { LiveReadOptions } from "./use-travel";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/* What a family has once its wedding is over (CP-40, CP-41, D-428), and the team's two sides of it. */

const afterwardsKey = (projectId: string) =>
  [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "afterwards"] as const;
const galleryKey = (projectId: string) => [...WEDDINGS_QUERY_KEY, projectId, "gallery"] as const;

/**
 * The family's photos, what the reader told AMPM, and whether they are asked still. Only a wedding that is over has any.
 *
 *   const { data } = useAfterwards(wedding.id, { enabled: isWeddingOver(wedding.status) });
 */
export function useAfterwards(projectId: string, { enabled = true }: LiveReadOptions = {}) {
  const api = useApiClient();
  return useQuery<FamilyAfterwards>({
    queryKey: afterwardsKey(projectId),
    queryFn: ({ signal }) =>
      api.get(`/projects/weddings/${projectId}/afterwards`, familyAfterwards, signal),
    enabled,
  });
}

/**
 * How it was, told once. A refusal has the page read again: somebody told already, on another of their devices.
 *
 *   tell.mutate({ rating: 5, keepDoing: null, mayQuote: false });
 */
export function useTellAmpm(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = afterwardsKey(projectId);
  return useMutation<FamilyAfterwards, Error, FeedbackRequest>({
    mutationFn: (body) =>
      api.request(`/projects/weddings/${projectId}/feedback`, {
        ...{ method: "POST", body, schema: familyAfterwards },
      }),
    onSuccess: (after) => queryClient.setQueryData(queryKey, after),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/** The link to a wedding's photos, for those of the team who put it in. */
export function useWeddingGallery(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingGallery>({
    queryKey: galleryKey(projectId),
    queryFn: ({ signal }) =>
      api.get(`${WEDDINGS_PATH}/${projectId}/gallery`, weddingGallery, signal),
  });
}

/**
 * Puts the link in, changes it, or takes it away.
 *
 *   set.mutate({ gallery: { url: "https://photos.example.com/rhea", note: null } });
 */
export function useSetWeddingGallery(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = galleryKey(projectId);
  return useMutation<WeddingGallery, Error, GalleryRequest>({
    mutationFn: (body) =>
      api.request(`${WEDDINGS_PATH}/${projectId}/gallery`, {
        ...{ method: "PUT", body, schema: weddingGallery },
      }),
    onSuccess: (gallery) => queryClient.setQueryData(queryKey, gallery),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/** What a wedding's family told AMPM, the newest first. */
export function useWeddingFeedback(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingFeedback>({
    queryKey: [...WEDDINGS_QUERY_KEY, projectId, "feedback"],
    queryFn: ({ signal }) =>
      api.get(`${WEDDINGS_PATH}/${projectId}/feedback`, weddingFeedback, signal),
  });
}
