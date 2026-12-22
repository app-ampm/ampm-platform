import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  functionProgramme,
  type FunctionProgramme,
  type ProgrammeItemCreateInput,
  type ProgrammeItemUpdateInput,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { functionsKey, functionsPath } from "./use-wedding-functions";

/*
 * A function's programme as its team works it (TW-35, AC-07.3). Each write answers with the programme as it
 * then stands, in the order it happens. One that is refused has the wedding's functions read again, since
 * this one may have been cancelled first.
 */

const programmeKey = (projectId: string, functionId: string) =>
  [...functionsKey(projectId), functionId, "programme"] as const;
const programmePath = (projectId: string, functionId: string) =>
  `${functionsPath(projectId)}/${functionId}/programme`;

/**
 * The lines of a function's programme, those the family reads and those it does not.
 *
 *   const programme = useFunctionProgramme(wedding.id, functionId, { enabled: canReadProgramme });
 */
export function useFunctionProgramme(
  projectId: string,
  functionId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<FunctionProgramme>({
    queryKey: programmeKey(projectId, functionId),
    queryFn: ({ signal }) =>
      api.get(programmePath(projectId, functionId), functionProgramme, signal),
    enabled,
  });
}

interface LineWrite {
  readonly method: "POST" | "PATCH" | "DELETE";
  /** Under the programme: nothing, or `/<id>`. */
  readonly path?: string;
  readonly body?: object;
}

/** One write to a programme, put on the page as it is answered. */
function useLineWrite<Given>(
  projectId: string,
  functionId: string,
  write: (given: Given) => LineWrite,
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<FunctionProgramme, Error, Given>({
    mutationFn: (given) => {
      const { path = "", ...sent } = write(given);
      return api.request(`${programmePath(projectId, functionId)}${path}`, {
        ...sent,
        schema: functionProgramme,
      });
    },
    onSuccess: (programme) => {
      queryClient.setQueryData(programmeKey(projectId, functionId), programme);
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: functionsKey(projectId) }),
  });
}

/**
 * Add a line. Left out, `clientVisible` is what the writer may give it: shared with the family by one who
 * may share, and the team's own from anyone else.
 *
 *   const add = useAddProgrammeLine(wedding.id, functionId);
 *   add.mutate({ startTime: "20:15", title: "Family performances" });
 */
export function useAddProgrammeLine(projectId: string, functionId: string) {
  return useLineWrite<ProgrammeItemCreateInput>(projectId, functionId, (body) => ({
    method: "POST",
    body,
  }));
}

/** The line a change is of, and what it changes. */
export interface ProgrammeLineChange {
  readonly itemId: string;
  readonly body: ProgrammeItemUpdateInput;
}

/** Change a line, or share it with the family (`clientVisible`): only what is sent. */
export function useUpdateProgrammeLine(projectId: string, functionId: string) {
  return useLineWrite<ProgrammeLineChange>(projectId, functionId, ({ itemId, body }) => ({
    method: "PATCH",
    path: `/${itemId}`,
    body,
  }));
}

/** Take a line off the programme. */
export function useRemoveProgrammeLine(projectId: string, functionId: string) {
  return useLineWrite<string>(projectId, functionId, (itemId) => ({
    method: "DELETE",
    path: `/${itemId}`,
  }));
}
