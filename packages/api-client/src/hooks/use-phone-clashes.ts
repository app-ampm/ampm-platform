import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { weddingPhoneClashes, type WeddingPhoneClashes } from "@ampm/core";

import { useApiClient } from "../provider";
import { phoneClashesKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * What the team's phones sent of a wedding that AMPM didn't take (AC-33.3, D-415), for whoever runs it. Read with a signal
 * only: a phone doesn't keep it.
 */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/phone-clashes`;

/** A phone that finds a signal again is heard of on the wedding's page within this time. */
export const PHONE_CLASHES_REFRESH_MS = 60_000;

/**
 * The ones nobody has looked at yet, the newest first. Only for somebody who runs the wedding, while the wedding day is
 * switched on: anybody else is refused.
 *
 * @example
 * const clashes = usePhoneClashes(wedding.id, { enabled: isMine }).data?.clashes ?? [];
 */
export function usePhoneClashes(projectId: string, { enabled }: { readonly enabled: boolean }) {
  const api = useApiClient();
  return useQuery<WeddingPhoneClashes>({
    queryKey: phoneClashesKey(projectId),
    queryFn: ({ signal }) => api.get(pathOf(projectId), weddingPhoneClashes, signal),
    refetchInterval: PHONE_CLASHES_REFRESH_MS,
    enabled,
  });
}

/**
 * Lets one go, once they have looked at it. It answers with those that are left.
 *
 * @example
 * useLookedAtClash(wedding.id).mutate(clash.id);
 */
export function useLookedAtClash(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingPhoneClashes, Error, string>({
    mutationFn: (changeId) =>
      api.request(`${pathOf(projectId)}/${changeId}/looked`, {
        ...{ method: "POST", schema: weddingPhoneClashes },
      }),
    onSuccess: (left) => queryClient.setQueryData(phoneClashesKey(projectId), left),
    onError: () => queryClient.invalidateQueries({ queryKey: phoneClashesKey(projectId) }),
  });
}
