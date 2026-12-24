import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  weddingClientRecords,
  weddingProjectLinkedCounts,
  type WeddingClientRecords,
  type WeddingProjectLinkChoice,
  type WeddingProjectLinkedCounts,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { APPROVALS_QUERY_KEY } from "./approval-keys";
import { CLIENT_SAVED_HOTELS_QUERY_KEY } from "./use-client-saved-hotels";
import { STAFF_ENQUIRIES_QUERY_KEY } from "./use-staff-enquiries";
import { STAFF_SERVICE_AGREEMENTS_QUERY_KEY } from "./use-staff-service-agreements";
import { WEDDING_SETUP_QUERY_KEY, WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

const recordsPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/records`;

/**
 * Reads again what lists a client's records, once a wedding took some: they belong to it now, wherever they
 * are shown.
 *
 *   onSuccess: () => readClientRecordsAgain(queryClient),
 */
export function readClientRecordsAgain(queryClient: QueryClient): void {
  for (const queryKey of [
    WEDDINGS_QUERY_KEY,
    WEDDING_SETUP_QUERY_KEY,
    STAFF_ENQUIRIES_QUERY_KEY,
    STAFF_SERVICE_AGREEMENTS_QUERY_KEY,
    CLIENT_SAVED_HOTELS_QUERY_KEY,
  ]) {
    void queryClient.invalidateQueries({ queryKey });
  }
}

/**
 * What the wedding's client has with AMPM that is on no wedding yet (D-347): saved hotels, hotel enquiries
 * and agreements. For whoever may edit the wedding; `enabled: false` asks nothing.
 *
 *   const records = useWeddingOpenRecords(wedding.id, { enabled: canEdit(wedding) });
 */
export function useWeddingOpenRecords(
  projectId: string,
  options: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingClientRecords>({
    queryKey: [...WEDDINGS_QUERY_KEY, projectId, "records"],
    queryFn: ({ signal }) => api.get(recordsPath(projectId), weddingClientRecords, signal),
    enabled: options.enabled ?? true,
  });
}

/**
 * Puts those chosen on the wedding, all or none: one that went to another wedding meanwhile refuses them all.
 *
 *   const add = useAddWeddingRecords(wedding.id);
 *   add.mutate({ savedHotelIds: [], enquiryIds: [enquiry.id], serviceAgreementIds: [] });
 */
export function useAddWeddingRecords(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingProjectLinkedCounts, Error, WeddingProjectLinkChoice>({
    mutationFn: (body) =>
      api.request(recordsPath(projectId), {
        method: "POST",
        body,
        schema: weddingProjectLinkedCounts,
      }),
    onSuccess: () => {
      readClientRecordsAgain(queryClient);
      // A hotel's offer the client was sent already is the family's to approve from now on (D-317).
      void queryClient.invalidateQueries({ queryKey: APPROVALS_QUERY_KEY });
    },
  });
}
