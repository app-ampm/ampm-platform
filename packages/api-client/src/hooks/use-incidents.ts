import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  incidentReport,
  weddingIncidents,
  type IncidentCreateInput,
  type IncidentGiveRequest,
  type IncidentMoveRequest,
  type IncidentNoteRequest,
  type IncidentUpdateRequest,
  type NewPhoneChange,
  type WeddingIncidents,
} from "@ampm/core";

import type { ThroughPhone } from "../client";
import { useApiClient } from "../provider";
import { isThroughPhone, throughPhone } from "../through-phone";
import { incidentsKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * What goes wrong at a wedding, who has it and what fixed it (TW-75, D-411). Each write answers with all of them. One is
 * reported, written about, moved and given without a signal too, on a phone that keeps the wedding (D-413).
 */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/incidents`;

/** Somebody else's news of one is on the page within this time. */
export const INCIDENTS_REFRESH_MS = 30_000;

/** A wedding's incidents, with its functions and everybody one may be given to. */
export function useIncidents(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingIncidents>({
    queryKey: incidentsKey(projectId),
    queryFn: ({ signal }) => api.get(pathOf(projectId), weddingIncidents, signal),
    refetchInterval: INCIDENTS_REFRESH_MS,
  });
}

interface IncidentWrite {
  readonly method: "POST" | "PATCH" | "PUT";
  /** After the incidents' own address. */
  readonly path: string;
  readonly body: object;
}

/** The same as a phone's list has it, from what the page shows. */
type AsChange<Given> = (given: Given, shown: WeddingIncidents | undefined) => NewPhoneChange | null;

/** An incident as the page shows it, for a change that says where it stood. */
const shownAs = (shown: WeddingIncidents | undefined, incidentId: string) =>
  shown?.incidents.find(({ id }) => id === incidentId);

function useIncidentWrite<Given>(
  projectId: string,
  write: (given: Given) => IncidentWrite,
  asChange: AsChange<Given> = () => null,
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = incidentsKey(projectId);
  return useMutation<WeddingIncidents | ThroughPhone, Error, Given>({
    mutationFn: async (given) => {
      const onPhone = await throughPhone(api, () =>
        asChange(given, queryClient.getQueryData(queryKey)),
      );
      if (onPhone) return onPhone;
      const { path, ...sent } = write(given);
      return api.request(`${pathOf(projectId)}${path}`, { ...sent, schema: weddingIncidents });
    },
    onSuccess: (incidents) => {
      if (!isThroughPhone(incidents)) queryClient.setQueryData(queryKey, incidents);
    },
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/**
 * Report that something is wrong, with who sees to it where that is known.
 *
 *   const report = useReportIncident(wedding.id);
 *   report.mutate({ functionId, category: "venue", severity: "high", title, description: null, holder: null });
 */
export const useReportIncident = (projectId: string) =>
  useIncidentWrite<IncidentCreateInput>(
    projectId,
    (body) => ({ method: "POST", path: "", body }),
    ({ happenedAt: _, ...said }) => {
      const body = incidentReport.safeParse(said).data;
      return body ? { kind: "incident_report", projectId, body } : null;
    },
  );

export interface IncidentEdit {
  readonly incidentId: string;
  readonly change: IncidentUpdateRequest;
}
/** Change what one says, when somebody looks at it again, or whether the family reads of it. */
export const useChangeIncident = (projectId: string) =>
  useIncidentWrite<IncidentEdit>(projectId, ({ incidentId, change }) => ({
    method: "PATCH",
    path: `/${incidentId}`,
    body: change,
  }));

export interface IncidentGiving {
  readonly incidentId: string;
  readonly give: IncidentGiveRequest;
}
/** Give one to somebody, whoever had it before. */
export const useGiveIncident = (projectId: string) =>
  useIncidentWrite<IncidentGiving>(
    projectId,
    ({ incidentId, give }) => ({ method: "PUT", path: `/${incidentId}/holder`, body: give }),
    ({ incidentId, give: { holder, nextCheckAt } }, shown) => {
      const seen = shownAs(shown, incidentId)?.holder;
      if (seen === undefined) return null;
      const body = { holder, nextCheckAt };
      return { kind: "incident_give", projectId, recordId: incidentId, seen, body };
    },
  );

export interface IncidentMove {
  readonly incidentId: string;
  readonly move: IncidentMoveRequest;
}
/** Say where one is: somebody is on it, it goes up, it is fixed, closed, or back. */
export const useMoveIncident = (projectId: string) =>
  useIncidentWrite<IncidentMove>(
    projectId,
    ({ incidentId, move }) => ({ method: "PUT", path: `/${incidentId}/status`, body: move }),
    ({ incidentId, move: { status, text } }, shown) => {
      const seen = shownAs(shown, incidentId)?.status;
      if (seen === undefined) return null;
      const body = { status, text };
      return { kind: "incident_move", projectId, recordId: incidentId, seen, body };
    },
  );

export interface IncidentNote {
  readonly incidentId: string;
  readonly note: IncidentNoteRequest;
}
/** Write something down about one, for everybody who reads it. */
export const useNoteIncident = (projectId: string) =>
  useIncidentWrite<IncidentNote>(
    projectId,
    ({ incidentId, note }) => ({ method: "POST", path: `/${incidentId}/notes`, body: note }),
    ({ incidentId: recordId, note: { text } }) => ({
      ...{ kind: "incident_note", projectId, recordId },
      body: { text },
    }),
  );
