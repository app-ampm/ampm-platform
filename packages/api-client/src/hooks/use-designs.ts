import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  designDetail,
  designList,
  designPeople,
  designRemoved,
  type DesignCreateInput,
  type DesignDetail,
  type DesignList,
  type DesignPeople,
  type DesignRemoved,
  type DesignUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import {
  designKey,
  designPath,
  designsKey,
  designsPath,
  useKeepDesign,
  useReadDesignsAgain,
  useReadSharedDesignsAgain,
  type DesignOf,
} from "./design-keys";

/*
 * A wedding's designs as the team works on them (TW-40, D-336): what each is of, whose it is, and where its versions
 * have it. Every change answers with the whole design. The family's own view of them is in `use-client-designs.ts`.
 */

export type { DesignOf } from "./design-keys";

interface ReadOptions {
  readonly enabled?: boolean;
}

/**
 * Every design of a wedding, those with the family first and those put away last.
 *
 *   const designs = useDesigns(wedding.id).data?.items;
 */
export function useDesigns(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<DesignList>({
    queryKey: designsKey(projectId),
    queryFn: ({ signal }) => api.get(designsPath(projectId), designList, signal),
    enabled,
  });
}

/** How often a design is read again while one of its pictures is still being checked. */
const WHILE_CHECKING_MS = 4000;

const isChecking = (design: DesignDetail | undefined): boolean =>
  design?.versions.some(({ pictures }) =>
    pictures.some(({ scanStatus }) => scanStatus === "pending"),
  ) ?? false;

/** One design with every version of it, the newest first; read again by itself while a picture is being checked. */
export function useDesign(of: DesignOf, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<DesignDetail>({
    queryKey: designKey(of),
    queryFn: ({ signal }) => api.get(designPath(of), designDetail, signal),
    enabled,
    refetchInterval: ({ state }) => (isChecking(state.data) ? WHILE_CHECKING_MS : false),
  });
}

/** Whom a design can be given to. Ask only for someone who may add one. */
export function useDesignPeople(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<DesignPeople>({
    queryKey: [...designsKey(projectId), "people"],
    queryFn: ({ signal }) => api.get(`${designsPath(projectId)}/people`, designPeople, signal),
    enabled,
  });
}

/** Begin a design. The family sees nothing of it until a version is shared. */
export function useCreateDesign(projectId: string) {
  const api = useApiClient();
  const keep = useKeepDesign(projectId);
  const readAgain = useReadDesignsAgain(projectId);
  return useMutation<DesignDetail, Error, DesignCreateInput>({
    mutationFn: (body) =>
      api.request(designsPath(projectId), { method: "POST", body, schema: designDetail }),
    onSuccess: keep,
    onSettled: readAgain,
  });
}

/** Change what it is called, what it is for, its brief, or whose it is: only the fields sent. */
export function useUpdateDesign(of: DesignOf) {
  const api = useApiClient();
  const keep = useKeepDesign(of.projectId);
  const readAgain = useReadDesignsAgain(of.projectId);
  return useMutation<DesignDetail, Error, DesignUpdateRequest>({
    mutationFn: (body) =>
      api.request(designPath(of), { method: "PATCH", body, schema: designDetail }),
    onSuccess: keep,
    onSettled: readAgain,
  });
}

/** Take off a design the family was never shown, with its versions and pictures. */
export function useDeleteDesign({ projectId, designId }: DesignOf) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = useReadDesignsAgain(projectId);
  return useMutation<DesignRemoved, Error, void>({
    mutationFn: () =>
      api.request(designPath({ projectId, designId }), { method: "DELETE", schema: designRemoved }),
    // What was read of it goes first: it is not there to be read again.
    onSuccess: () => queryClient.removeQueries({ queryKey: designKey({ projectId, designId }) }),
    onSettled: readAgain,
  });
}

/** Put a design away, which takes back what the family was deciding on, or bring it back. */
export function useMoveDesign(of: DesignOf) {
  const api = useApiClient();
  const keep = useKeepDesign(of.projectId);
  const readAgain = useReadSharedDesignsAgain(of.projectId);
  return useMutation<DesignDetail, Error, "archive" | "restore">({
    mutationFn: (move) =>
      api.request(`${designPath(of)}/${move}`, { method: "POST", schema: designDetail }),
    onSuccess: keep,
    onSettled: readAgain,
  });
}
