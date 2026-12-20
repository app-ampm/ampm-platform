import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { pushDeviceState, type PushDeviceState, type RegisterPushDevice } from "@ampm/core";

import { useApiClient } from "../provider";

/*
 * The phone the person is signed in on, and whether it gets their notices as pushes (W8 slice 8c,
 * D-245). The API knows the phone by its session, so signing out forgets it. Every change answers the
 * new state, which replaces the cached one.
 */

export const PUSH_DEVICE_QUERY_KEY = ["me", "push-device"] as const;
const PATH = "/me/push-device";

/**
 * Whether AMPM can push at all, and whether this phone is registered. Ask for permission only while
 * `available`.
 *
 *   const { data } = usePushDevice();
 *   const canOffer = data?.available && !data.registered;
 */
export function usePushDevice(options: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<PushDeviceState>({
    queryKey: PUSH_DEVICE_QUERY_KEY,
    queryFn: ({ signal }) => api.get(PATH, pushDeviceState, signal),
    enabled: options.enabled ?? true,
  });
}

function useStoreState() {
  const queryClient = useQueryClient();
  return (state: PushDeviceState) => queryClient.setQueryData(PUSH_DEVICE_QUERY_KEY, state);
}

/**
 * Registers this phone with the token Expo gave the app. Safe to repeat: the app sends it at each start,
 * since a token can change.
 *
 *   register.mutate({ token, platform: "ios" });
 */
export function useRegisterPushDevice() {
  const api = useApiClient();
  return useMutation<PushDeviceState, Error, RegisterPushDevice>({
    mutationFn: (body) => api.request(PATH, { method: "PUT", body, schema: pushDeviceState }),
    onSuccess: useStoreState(),
  });
}

/** Turns pushes off on this phone; the person's other phones keep theirs. */
export function useRemovePushDevice() {
  const api = useApiClient();
  return useMutation<PushDeviceState, Error, void>({
    mutationFn: () => api.request(PATH, { method: "DELETE", schema: pushDeviceState }),
    onSuccess: useStoreState(),
  });
}
