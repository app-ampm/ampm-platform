import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  failures,
  phoneApps,
  providerKeys,
  updatesBoard,
  type Failures,
  type PhoneApps,
  type ProviderKeys,
  type RemoveProviderKeys,
  type SaveProviderKeys,
  type StartUpdateJob,
  type UpdatesBoard,
} from "@ampm/core";

import { useApiClient } from "../provider";

/*
 * The Developer page, a Super Admin's alone: what runs and what is new (D-437), the keys of the providers (D-436), and
 * what failed lately (D-452).
 * No key ever comes back from here, only how it ends.
 */

const UPDATES_PATH = "/admin/developer/updates";
const PHONES_PATH = `${UPDATES_PATH}/apps`;
const KEYS_PATH = "/admin/developer/keys";
const FAILURES_PATH = "/admin/developer/failures";

const BOARD_QUERY_KEY = ["admin", "developer", "updates"] as const;
const PHONES_QUERY_KEY = ["admin", "developer", "apps"] as const;
const KEYS_QUERY_KEY = ["admin", "developer", "keys"] as const;
const FAILURES_QUERY_KEY = ["admin", "developer", "failures"] as const;

/** How often the board is read again: while something is being done, and while nothing is. */
const WHILE_BUSY_MS = 3_000;
const WHILE_QUIET_MS = 20_000;

/**
 * What runs, what is new, and how far the job that runs is; read again by itself. While a new version goes live the API
 * starts again, so a read or two may fail then: what was read before stays.
 *
 *   const { data: board } = useUpdatesBoard();
 */
export function useUpdatesBoard() {
  const api = useApiClient();
  return useQuery<UpdatesBoard>({
    queryKey: BOARD_QUERY_KEY,
    queryFn: ({ signal }) => api.get(UPDATES_PATH, updatesBoard, signal),
    refetchInterval: ({ state }) => (state.data?.current ? WHILE_BUSY_MS : WHILE_QUIET_MS),
  });
}

/**
 * Has the server look again now. Its answer is on the board some seconds later.
 *
 *   look.mutate();
 */
export function useLookForUpdates() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<UpdatesBoard, Error, void>({
    mutationFn: () =>
      api.request(`${UPDATES_PATH}/look`, { method: "POST", body: {}, schema: updatesBoard }),
    onSuccess: (board) => {
      queryClient.setQueryData(BOARD_QUERY_KEY, board);
      void queryClient.invalidateQueries({ queryKey: PHONES_QUERY_KEY });
    },
  });
}

/**
 * Asks for one of the four jobs: put the latest version live, go back, send the phones an update, make a new app.
 *
 *   start.mutate({ kind: "release", commit: board.report.latest.commit });
 */
export function useStartUpdate() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<UpdatesBoard, Error, StartUpdateJob>({
    mutationFn: (body) =>
      api.request(`${UPDATES_PATH}/jobs`, { method: "POST", body, schema: updatesBoard }),
    onSuccess: (board) => queryClient.setQueryData(BOARD_QUERY_KEY, board),
    // Refused: something changed since the page was read, so it is read again.
    onError: () => void queryClient.invalidateQueries({ queryKey: BOARD_QUERY_KEY }),
    // The code of the authenticator is among what was sent, and is not kept once the sheet lets go.
    gcTime: 0,
  });
}

/**
 * The phone apps as Expo knows them, or why it can't be asked. `since` is what the answer hangs on, the last job that
 * ended: Expo is asked again once another one has.
 *
 *   const { data: phones } = usePhoneApps(board.history[0]?.id);
 */
export function usePhoneApps(since: string | undefined) {
  const api = useApiClient();
  return useQuery<PhoneApps>({
    queryKey: [...PHONES_QUERY_KEY, since ?? null],
    queryFn: ({ signal }) => api.get(PHONES_PATH, phoneApps, signal),
    placeholderData: (before) => before,
  });
}

/**
 * Each provider's keys: whether they are there, where from, and how each ends.
 *
 *   const { data: keys } = useProviderKeys();
 */
export function useProviderKeys() {
  const api = useApiClient();
  return useQuery<ProviderKeys>({
    queryKey: KEYS_QUERY_KEY,
    queryFn: ({ signal }) => api.get(KEYS_PATH, providerKeys, signal),
    gcTime: 0,
  });
}

/** Both changes answer with the keys as they are now; what was pasted is kept nowhere on this side. */
function useKeysChange<Body extends object>(path: string, method: "PUT" | "POST") {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ProviderKeys, Error, Body>({
    mutationFn: (body) => api.request(path, { method, body, schema: providerKeys }),
    gcTime: 0,
    onSuccess: (keys) => {
      queryClient.setQueryData(KEYS_QUERY_KEY, keys);
      void queryClient.invalidateQueries({ queryKey: PHONES_QUERY_KEY });
    },
  });
}

/**
 * Tries new keys with their provider and saves them. What is wrong comes back on its field (`values.apiKey`, `code`).
 *
 *   save.mutate({ set: "whatsapp", values: { accessToken }, code });
 */
export const useSaveProviderKeys = () => useKeysChange<SaveProviderKeys>(KEYS_PATH, "PUT");

/**
 * Takes the keys that were pasted for a provider away.
 *
 *   remove.mutate({ set: "expo", code });
 */
export const useRemoveProviderKeys = () =>
  useKeysChange<RemoveProviderKeys>(`${KEYS_PATH}/remove`, "POST");

/**
 * The jobs and the messages that failed in the last thirty days.
 *
 *   const { data, isPending, error } = useFailures();
 */
export function useFailures() {
  const api = useApiClient();
  return useQuery<Failures>({
    queryKey: FAILURES_QUERY_KEY,
    queryFn: ({ signal }) => api.get(FAILURES_PATH, failures, signal),
  });
}
