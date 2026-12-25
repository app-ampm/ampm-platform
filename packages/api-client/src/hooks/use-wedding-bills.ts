import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  weddingBillList,
  type DocumentLinkView,
  type PaymentEntryInput,
  type WeddingBillInput,
  type WeddingBillList,
  type WeddingBillUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { budgetKey } from "./use-budget";
import { OWED_QUERY_KEY } from "./use-owed-lists";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";
import { VENDORS_QUERY_KEY } from "./vendor-keys";

/*
 * What a wedding's hotels and vendors ask AMPM to pay, and what AMPM paid them (TW-81, D-325), for those who may
 * read each side. Every write answers with all the reader has of them; a bill on a line of the budget is also what
 * was spent on it, so the budget is read again too.
 */

const billsKey = (projectId: string) => [...WEDDINGS_QUERY_KEY, projectId, "bills"] as const;
const billsPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/bills`;

/** The bills the reader may see, what is owed first and the soonest due of it. */
export function useWeddingBills(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingBillList>({
    queryKey: billsKey(projectId),
    queryFn: ({ signal }) => api.get(billsPath(projectId), weddingBillList, signal),
    enabled,
  });
}

function useReadBillsAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => {
    // A vendor's own page says what was paid to it.
    const keys = [billsKey(projectId), budgetKey(projectId), OWED_QUERY_KEY, VENDORS_QUERY_KEY];
    for (const queryKey of keys) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

interface BillsWrite {
  readonly method: "POST" | "PATCH" | "DELETE";
  /** What follows the wedding's bills in the address. */
  readonly path?: string;
  readonly body?: object;
}

function useBillsWrite<T>(projectId: string, write: (given: T) => BillsWrite) {
  const api = useApiClient();
  const readAgain = useReadBillsAgain(projectId);
  return useMutation<WeddingBillList, Error, T>({
    mutationFn: (given) => {
      const { path = "", ...rest } = write(given);
      return api.request(`${billsPath(projectId)}${path}`, { ...rest, schema: weddingBillList });
    },
    onSettled: readAgain,
  });
}

/**
 * Write down what one of the wedding's hotels, or a vendor by name, asks for.
 *
 *   const add = useAddBill(wedding.id);
 *   add.mutate({ supplier: { party: "hotel", hotelId }, number, issueDate, dueDate, cost, lineId });
 */
export function useAddBill(projectId: string) {
  return useBillsWrite<WeddingBillInput>(projectId, (body) => ({ method: "POST", body }));
}

/** Change one: Finance and the Super Admin only. What is printed on it stands once some of it is paid. */
export function useUpdateBill(projectId: string, billId: string) {
  return useBillsWrite<WeddingBillUpdateRequest>(projectId, (body) => ({
    method: "PATCH",
    path: `/${billId}`,
    body,
  }));
}

/** Cancel one nothing was paid on, and say why. */
export function useCancelBill(projectId: string, billId: string) {
  return useBillsWrite<{ readonly reason: string }>(projectId, (body) => ({
    method: "POST",
    path: `/${billId}/cancel`,
    body,
  }));
}

/** Write down what AMPM paid on one. */
export function usePayBill(projectId: string, billId: string) {
  return useBillsWrite<PaymentEntryInput>(projectId, (body) => ({
    method: "POST",
    path: `/${billId}/payments`,
    body,
  }));
}

/** Take off a payment that was written by mistake, by its id. */
export function useTakeBillPaymentOff(projectId: string, billId: string) {
  return useBillsWrite<string>(projectId, (id) => ({
    method: "DELETE",
    path: `/${billId}/payments/${id}`,
  }));
}

/** Attach its PDF. Whoever writes one down gives it its first; the next comes from Finance. */
export function useAttachBillFile(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadBillsAgain(projectId);
  return useMutation<WeddingBillList, Error, { readonly billId: string; readonly file: BodyInit }>({
    mutationFn: ({ billId, file }) =>
      api.upload(`${billsPath(projectId)}/${billId}/file`, {
        body: file,
        contentType: "application/octet-stream",
        schema: weddingBillList,
      }),
    onSettled: readAgain,
  });
}

/** Mint a 15-minute link to its PDF. A mutation, since every link is written down: once per press. */
export function useBillFileLink(projectId: string, billId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, void>({
    mutationFn: async () => {
      const path = `${billsPath(projectId)}/${billId}/file/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
