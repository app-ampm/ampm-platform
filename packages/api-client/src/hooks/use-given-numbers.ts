import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  givenNumbersFile,
  weddingGivenNumbers,
  type GivenNumbersFile,
  type GiveNumbersRequest,
  type WeddingGivenNumbers,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { householdsKey } from "./guest-keys";
import { WEDDINGS_PATH } from "./wedding-keys";

/*
 * The numbers the hotel was given for a wedding's functions, beside those who come by now (AC-09.6, D-381). They hang
 * under the wedding's households, so whatever changes an answer has the difference read again.
 */

const givenKey = (projectId: string) =>
  [...householdsKey(projectId), "headcount", "given"] as const;
const givenPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/given-numbers`;

/** Every function with the numbers given for it, the last first. Asked only for whoever reads headcounts. */
export function useGivenNumbers(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingGivenNumbers>({
    queryKey: givenKey(projectId),
    queryFn: ({ signal }) => api.get(givenPath(projectId), weddingGivenNumbers, signal),
    enabled,
  });
}

/** Give the numbers of one function. Refused when somebody gave newer ones than the person saw. */
export function useGiveNumbers(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = givenKey(projectId);
  return useMutation<WeddingGivenNumbers, Error, GiveNumbersRequest>({
    mutationFn: (body) =>
      api.request(givenPath(projectId), { method: "POST", body, schema: weddingGivenNumbers }),
    onSuccess: (numbers) => void queryClient.setQueryData(queryKey, numbers),
    onSettled: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/** The Excel file for the hotel, as base64. The server notes each one as taken. */
export function useGivenNumbersFile(projectId: string) {
  const api = useApiClient();
  return useMutation<GivenNumbersFile, Error, void>({
    mutationFn: () => api.get(`${givenPath(projectId)}/file`, givenNumbersFile),
  });
}
