import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  weddingPayments,
  type MilestoneCreateInput,
  type MilestoneUpdateRequest,
  type PaymentEntryInput,
  type WeddingPayments,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { OWED_QUERY_KEY } from "./use-owed-lists";
import { LATE_QUERY_KEY } from "./use-wedding-late";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./use-weddings";

/*
 * What a wedding's client pays AMPM (TW-81, TW-82, D-325): its milestones, and the money on them. Every write
 * answers with all of it, and has it read again, with what is owed over every wedding; a refused one does too,
 * since somebody else may have changed it first.
 */

/** Everything read about what one wedding's client pays hangs under this. */
export const weddingPaymentsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "payments"] as const;
export const weddingPaymentsPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/payments`;

/** The milestones, the soonest due first, the invoices that were cancelled, and the totals. */
export function useWeddingPayments(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingPayments>({
    queryKey: weddingPaymentsKey(projectId),
    queryFn: ({ signal }) => api.get(weddingPaymentsPath(projectId), weddingPayments, signal),
    enabled,
  });
}

/** Has a wedding's payments read again, the lists over every wedding they are in, and what is late. */
export function useReadPaymentsAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [weddingPaymentsKey(projectId), OWED_QUERY_KEY, LATE_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

interface PaymentsWrite {
  readonly method: "POST" | "PATCH" | "DELETE";
  /** What follows the wedding's payments in the address. */
  readonly path: string;
  readonly body?: object;
}

/** One write to a wedding's payments, which answers with all of them. */
export function usePaymentsWrite<T>(projectId: string, write: (given: T) => PaymentsWrite) {
  const api = useApiClient();
  const readAgain = useReadPaymentsAgain(projectId);
  return useMutation<WeddingPayments, Error, T>({
    mutationFn: (given) => {
      const { path, ...rest } = write(given);
      return api.request(`${weddingPaymentsPath(projectId)}${path}`, {
        ...rest,
        schema: weddingPayments,
      });
    },
    onSettled: readAgain,
  });
}

/**
 * Add a part the client pays in: with no amount and no day it is "the rest".
 *
 *   const add = useAddMilestone(wedding.id);
 *   add.mutate({ name: "To hold your dates", amount, dueDate: "2027-01-15" });
 */
export function useAddMilestone(projectId: string) {
  return usePaymentsWrite<MilestoneCreateInput>(projectId, (body) => ({
    method: "POST",
    path: "/milestones",
    body,
  }));
}

/** Change one. While its invoice is with the family, only its name. */
export function useUpdateMilestone(projectId: string, milestoneId: string) {
  return usePaymentsWrite<MilestoneUpdateRequest>(projectId, (body) => ({
    method: "PATCH",
    path: `/milestones/${milestoneId}`,
    body,
  }));
}

/** What can be done with one milestone besides changing it. */
export type MilestoneStep =
  /** Take it off: only one with no invoice, ever, and no payment. */
  | { readonly step: "remove" }
  /** Let it go, and an invoice nothing was paid on with it. */
  | { readonly step: "waive"; readonly reason: string }
  /** Take it up again. */
  | { readonly step: "restore" }
  /** Tell the family that its invoice is due, or late. */
  | { readonly step: "remind" };

export function useMilestoneStep(projectId: string, milestoneId: string) {
  const path = `/milestones/${milestoneId}`;
  return usePaymentsWrite<MilestoneStep>(projectId, (given) => {
    if (given.step === "remove") return { method: "DELETE", path };
    const body = given.step === "waive" ? { body: { reason: given.reason } } : {};
    return { method: "POST", path: `${path}/${given.step}`, ...body };
  });
}

/** Write down what the client paid on a milestone. */
export function useReceivePayment(projectId: string, milestoneId: string) {
  return usePaymentsWrite<PaymentEntryInput>(projectId, (body) => ({
    method: "POST",
    path: `/milestones/${milestoneId}/received`,
    body,
  }));
}

/** Write down what AMPM gave back of one payment. */
export function useGiveBack(projectId: string, paymentId: string) {
  return usePaymentsWrite<PaymentEntryInput>(projectId, (body) => ({
    method: "POST",
    path: `/received/${paymentId}/refunds`,
    body,
  }));
}

/** Take off a payment or a refund that was written by mistake, by its id. */
export function useTakePaymentOff(projectId: string) {
  return usePaymentsWrite<string>(projectId, (id) => ({
    method: "DELETE",
    path: `/received/${id}`,
  }));
}
