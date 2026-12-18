import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  referenceDataView,
  referenceLeadSource,
  referenceServiceType,
  type LeadSourceCreateRequest,
  type LeadSourceUpdateRequest,
  type ReferenceDataView,
  type ReferenceLeadSource,
  type ReferenceServiceType,
  type ServiceTypeUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { ASSISTANCE_SERVICES_QUERY_KEY } from "./use-assistance-requests";
import { CONFIGURATIONS_QUERY_KEY } from "./use-configurations";
import { LEAD_SOURCES_QUERY_KEY } from "./use-lead-workspace";
import { REFERENCE_DATA_QUERY_KEY } from "./reference-data-keys";
import { SERVICE_TYPES_QUERY_KEY } from "./use-service-types";

export { REFERENCE_DATA_QUERY_KEY };

/*
 * TW-93 reference data (W7 slice 7d-1, D-237): the Super Admin's lead sources and service types. A write
 * refreshes this screen and every list that offers the same rows: the New lead form's sources, the
 * agreement picker's service types, the client's assistance services, and the configuration inventory
 * (a chargeable switch writes `consultancy.chargeable_services`).
 */

function useRefresh(): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [
      REFERENCE_DATA_QUERY_KEY,
      LEAD_SOURCES_QUERY_KEY,
      SERVICE_TYPES_QUERY_KEY,
      ASSISTANCE_SERVICES_QUERY_KEY,
      CONFIGURATIONS_QUERY_KEY,
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

/** Every lead source and service type, retired ones included (`GET /crm/reference-data`). */
export function useReferenceData() {
  const api = useApiClient();
  return useQuery<ReferenceDataView>({
    queryKey: REFERENCE_DATA_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/crm/reference-data", referenceDataView, signal),
  });
}

/**
 * Add a lead source (`POST /crm/lead-sources`); its key comes from the name.
 *
 *   const add = useCreateLeadSource();
 *   add.mutate({ name: "Wedding fair" });
 */
export function useCreateLeadSource() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<ReferenceLeadSource, Error, LeadSourceCreateRequest>({
    mutationFn: (body) =>
      api.request("/crm/lead-sources", { method: "POST", body, schema: referenceLeadSource }),
    onSuccess: refresh,
  });
}

/** The row a reference-data write changes, and how. */
export interface ReferenceChange<Body> {
  readonly id: string;
  readonly body: Body;
}

/** Rename or retire a lead source (`PATCH /crm/lead-sources/:id`). */
export function useUpdateLeadSource() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<ReferenceLeadSource, Error, ReferenceChange<LeadSourceUpdateRequest>>({
    mutationFn: ({ id, body }) =>
      api.request(`/crm/lead-sources/${id}`, {
        method: "PATCH",
        body,
        schema: referenceLeadSource,
      }),
    onSuccess: refresh,
  });
}

/** Rename, retire or mark chargeable a service type (`PATCH /crm/service-types/:id`). */
export function useUpdateServiceType() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<ReferenceServiceType, Error, ReferenceChange<ServiceTypeUpdateRequest>>({
    mutationFn: ({ id, body }) =>
      api.request(`/crm/service-types/${id}`, {
        method: "PATCH",
        body,
        schema: referenceServiceType,
      }),
    onSuccess: refresh,
  });
}
