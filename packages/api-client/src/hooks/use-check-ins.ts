import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  checkInList,
  functionCheckIns,
  weddingCheckIns,
  type CheckingIn,
  type CheckInList,
  type FunctionCheckIns,
  type WeddingCheckIns,
} from "@ampm/core";

import type { ThroughPhone } from "../client";
import { useApiClient } from "../provider";
import { isThroughPhone, throughPhone } from "../through-phone";
import type { LiveReadOptions } from "./use-travel";

import { checkInsKey, WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * Who is in the room at a wedding's functions (TW-50, D-422): who is in is asked for again and again while guests come, and
 * whom to look for is read once. Both are kept on a phone.
 */

const under = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}`;

/**
 * Whom each function expects, and who is in.
 *
 *   const { data } = useCheckIns(wedding.id, { refetchInterval: 20_000 });
 */
export function useCheckIns(
  projectId: string,
  { enabled = true, refetchInterval }: LiveReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<WeddingCheckIns>({
    queryKey: checkInsKey(projectId),
    queryFn: ({ signal }) => api.get(`${under(projectId)}/check-ins`, weddingCheckIns, signal),
    enabled,
    refetchInterval: refetchInterval ?? false,
  });
}

/** Everybody on the wedding's list as the door knows them, by household. */
export function useCheckInList(projectId: string, { enabled = true }: LiveReadOptions = {}) {
  const api = useApiClient();
  return useQuery<CheckInList>({
    queryKey: [...WEDDINGS_QUERY_KEY, projectId, "check-in-list"],
    queryFn: ({ signal }) => api.get(`${under(projectId)}/check-in-list`, checkInList, signal),
    enabled,
  });
}

export interface GuestsChecked extends CheckingIn {
  readonly functionId: string;
}

/**
 * Put guests in at a function, or take that back; without a signal too, on a phone that keeps the wedding (D-413).
 *
 *   const check = useCheckGuestsIn(wedding.id);
 *   check.mutate({ functionId, guestIds, isIn: true });
 */
export function useCheckGuestsIn(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = checkInsKey(projectId);
  return useMutation<FunctionCheckIns | ThroughPhone, Error, GuestsChecked>({
    mutationFn: async ({ functionId, ...body }) => {
      const change = { kind: "guests_in", projectId, recordId: functionId, body } as const;
      const onPhone = await throughPhone(api, () => change);
      if (onPhone) return onPhone;
      const path = `${under(projectId)}/check-ins/${functionId}`;
      return api.request(path, { method: "PUT", body, schema: functionCheckIns });
    },
    // At once: at a door somebody presses one after the other, and each stays as it was pressed.
    onSuccess: (entry) => {
      if (isThroughPhone(entry)) return;
      queryClient.setQueryData<WeddingCheckIns>(
        queryKey,
        (old) =>
          old && {
            functions: old.functions.map((each) =>
              each.function.id === entry.function.id ? entry : each,
            ),
          },
      );
    },
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}
