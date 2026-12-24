import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  budgetLineInternalView,
  weddingBudget,
  type BudgetAskRequest,
  type BudgetCorrectionRequest,
  type BudgetLineInternalView,
  type BudgetSharingRequest,
  type WeddingBudget,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { APPROVALS_QUERY_KEY } from "./approval-keys";
import { budgetKey, budgetPath } from "./use-budget";
import { readTasksAgain } from "./use-tasks";

/*
 * What passes between AMPM and the family about the budget (D-322): the lines they see, the amounts they are
 * asked to approve, and Finance's correction of one they did. Asking makes an approval, so the approvals are
 * read again with the budget.
 */

function useReadAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [budgetKey(projectId), APPROVALS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

/** Show lines to the family, or keep them to the team; one they were asked about stays theirs to see. */
export function useShareBudgetLines(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadAgain(projectId);
  return useMutation<WeddingBudget, Error, BudgetSharingRequest>({
    mutationFn: (body) =>
      api.request(`${budgetPath(projectId)}/sharing`, {
        method: "POST",
        body,
        schema: weddingBudget,
      }),
    onSettled: readAgain,
  });
}

/**
 * Ask the family to approve the planned amount of these lines: all of them, or none when one can't be asked
 * about. It shares the lines with them.
 *
 *   const ask = useAskAboutBudget(wedding.id);
 *   ask.mutate({ lineIds: [line.id], answerBy: "2027-10-02" });
 */
export function useAskAboutBudget(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadAgain(projectId);
  return useMutation<WeddingBudget, Error, BudgetAskRequest>({
    mutationFn: (body) =>
      api.request(`${budgetPath(projectId)}/approvals`, {
        method: "POST",
        body,
        schema: weddingBudget,
      }),
    onSettled: readAgain,
  });
}

/** Take the question about a line back, while the family has not settled it. */
export function useTakeBackBudgetAsk(projectId: string, lineId: string) {
  const api = useApiClient();
  const readAgain = useReadAgain(projectId);
  return useMutation<BudgetLineInternalView, Error, void>({
    mutationFn: () =>
      api.request(`${budgetPath(projectId)}/lines/${lineId}/approval`, {
        method: "DELETE",
        schema: budgetLineInternalView,
      }),
    onSettled: readAgain,
  });
}

/**
 * Correct an amount the family approved, with the reason: Finance only (AC-36.2). One that goes far enough has
 * those it touches look again (D-327).
 */
export function useCorrectApprovedAmount(projectId: string, lineId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = useReadAgain(projectId);
  return useMutation<BudgetLineInternalView, Error, BudgetCorrectionRequest>({
    mutationFn: (body) =>
      api.request(`${budgetPath(projectId)}/lines/${lineId}/correction`, {
        method: "POST",
        body,
        schema: budgetLineInternalView,
      }),
    onSettled: () => {
      readAgain();
      readTasksAgain(queryClient);
    },
  });
}
