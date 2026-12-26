import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  checklistTemplate,
  weddingReadiness,
  type CheckCreateInput,
  type ChecklistTemplate,
  type ChecklistTemplateInput,
  type CheckMarkInput,
  type CheckUpdateRequest,
  type ExceptionAnswerRequest,
  type ExceptionAskRequest,
  type NewPhoneChange,
  type ReadinessStartRequest,
  type WeddingReadiness,
} from "@ampm/core";

import type { ThroughPhone } from "../client";
import { useApiClient } from "../provider";
import { isThroughPhone, throughPhone } from "../through-phone";
import { functionsKey, LATE_QUERY_KEY, readinessKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * What has to be right before a wedding's functions go live (TW-74, D-401, D-402). Each write answers with all of it.
 */

/** How ready each function is, with its checks. */
export function useReadiness(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingReadiness>({
    queryKey: readinessKey(projectId),
    queryFn: ({ signal }) =>
      api.get(`${WEDDINGS_PATH}/${projectId}/readiness`, weddingReadiness, signal),
    enabled,
  });
}

interface ReadinessWrite {
  readonly method: "POST" | "PATCH" | "PUT" | "DELETE";
  /** After the readiness's own address. */
  readonly path: string;
  readonly body?: object;
}

/** The same as a phone's list has it, from what the page shows. */
type AsChange<Given> = (given: Given, shown: WeddingReadiness | undefined) => NewPhoneChange | null;

/** One write, put on the page as it is answered; a refused one has it read again. */
function useReadinessWrite<Given>(
  projectId: string,
  write: (given: Given) => ReadinessWrite,
  asChange: AsChange<Given> = () => null,
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = readinessKey(projectId);
  return useMutation<WeddingReadiness | ThroughPhone, Error, Given>({
    mutationFn: async (given) => {
      const onPhone = await throughPhone(api, () =>
        asChange(given, queryClient.getQueryData(queryKey)),
      );
      if (onPhone) return onPhone;
      const { path, ...sent } = write(given);
      const address = `${WEDDINGS_PATH}/${projectId}/readiness${path}`;
      return api.request(address, { ...sent, schema: weddingReadiness });
    },
    onSuccess: (readiness) => {
      if (isThroughPhone(readiness)) return;
      queryClient.setQueryData(queryKey, readiness);
      // A function says how ready it is, and a check that is done is late no more.
      void queryClient.invalidateQueries({ queryKey: functionsKey(projectId) });
      void queryClient.invalidateQueries({ queryKey: LATE_QUERY_KEY });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/** Give functions their checks from AMPM's list: those named, or every one that has none. */
export const useStartReadiness = (projectId: string) =>
  useReadinessWrite<ReadinessStartRequest>(projectId, (body) => ({
    method: "POST",
    path: "",
    body,
  }));

/** One more check for a function. */
export interface NewCheck {
  readonly functionId: string;
  readonly check: CheckCreateInput;
}

export const useAddCheck = (projectId: string) =>
  useReadinessWrite<NewCheck>(projectId, ({ functionId, check }) => ({
    method: "POST",
    path: `/functions/${functionId}/checks`,
    body: check,
  }));

export interface CheckChange {
  readonly checkId: string;
  readonly change: CheckUpdateRequest;
}

export const useChangeCheck = (projectId: string) =>
  useReadinessWrite<CheckChange>(projectId, ({ checkId, change }) => ({
    method: "PATCH",
    path: `/checks/${checkId}`,
    body: change,
  }));

/** Take a check away, by its id. */
export const useRemoveCheck = (projectId: string) =>
  useReadinessWrite<string>(projectId, (checkId) => ({
    method: "DELETE",
    path: `/checks/${checkId}`,
  }));

export interface CheckMark {
  readonly checkId: string;
  readonly mark: CheckMarkInput;
}

/** Say where a check stands; it works without a signal on a phone that keeps the wedding (D-413). */
export const useMarkCheck = (projectId: string) =>
  useReadinessWrite<CheckMark>(
    projectId,
    ({ checkId, mark }) => ({ method: "PUT", path: `/checks/${checkId}/status`, body: mark }),
    ({ checkId, mark: { status, blockedReason = null } }, shown) => {
      const checks = shown?.functions.flatMap((each) => each.checks ?? []);
      const check = checks?.find(({ id }) => id === checkId);
      if (!check) return null;
      const of = { projectId, recordId: checkId, seen: check.status };
      return { kind: "check_mark", ...of, body: { status, blockedReason } };
    },
  );

export interface ExceptionWish {
  readonly checkId: string;
  readonly wish: ExceptionAskRequest;
}

/** Ask a Super Admin to let its function go live without a check, for a time. */
export const useAskException = (projectId: string) =>
  useReadinessWrite<ExceptionWish>(projectId, ({ checkId, wish }) => ({
    method: "POST",
    path: `/checks/${checkId}/exception`,
    body: wish,
  }));

export interface ExceptionAnswer {
  readonly checkId: string;
  readonly answer: ExceptionAnswerRequest;
}

/** A Super Admin's answer to it. */
export const useAnswerException = (projectId: string) =>
  useReadinessWrite<ExceptionAnswer>(projectId, ({ checkId, answer }) => ({
    method: "PUT",
    path: `/checks/${checkId}/exception/answer`,
    body: answer,
  }));

/** Take back what was asked or, for a Super Admin, what was allowed; by the check's id. */
export const useTakeBackException = (projectId: string) =>
  useReadinessWrite<string>(projectId, (checkId) => ({
    method: "DELETE",
    path: `/checks/${checkId}/exception`,
  }));

const TEMPLATE_PATH = "/admin/checklists/function-readiness";
const TEMPLATE_QUERY_KEY = ["admin", "checklists", "function-readiness"] as const;

/** AMPM's own list, which every function is given (Settings). */
export function useChecklistTemplate({ enabled = true }: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<ChecklistTemplate>({
    queryKey: TEMPLATE_QUERY_KEY,
    queryFn: ({ signal }) => api.get(TEMPLATE_PATH, checklistTemplate, signal),
    enabled,
  });
}

/** Writes the whole list, in its order. */
export function useSaveChecklistTemplate() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ChecklistTemplate, Error, ChecklistTemplateInput>({
    mutationFn: (body) =>
      api.request(TEMPLATE_PATH, { method: "PUT", body, schema: checklistTemplate }),
    onSuccess: (saved) => void queryClient.setQueryData(TEMPLATE_QUERY_KEY, saved),
    onError: () => void queryClient.invalidateQueries({ queryKey: TEMPLATE_QUERY_KEY }),
  });
}
