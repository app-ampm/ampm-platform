import { beforeEach, describe, expect, it, vi } from "vitest";

import { ASSISTANCE_SERVICES_QUERY_KEY } from "./use-assistance-requests";
import { CONFIGURATIONS_QUERY_KEY, useUpdateConfiguration } from "./use-configurations";
import { LEAD_QUESTIONNAIRE_QUERY_KEY, LEAD_SOURCES_QUERY_KEY } from "./use-lead-workspace";
import { ME_QUERY_KEY } from "./use-me";
import {
  REFERENCE_DATA_QUERY_KEY,
  useCreateLeadSource,
  useReferenceData,
  useUpdateLeadSource,
  useUpdateServiceType,
} from "./use-reference-data";
import { SERVICE_TYPES_QUERY_KEY } from "./use-service-types";

const ID = "0192f1a0-0000-7000-8000-0000000d0001";

interface Request {
  readonly path: string;
  readonly method: string | undefined;
}

interface Seen {
  mutationFn: ((variables: unknown) => unknown) | null;
  queryFn: ((context: { signal: undefined }) => unknown) | null;
  onSuccess: ((...args: unknown[]) => void) | null;
  readonly invalidated: unknown[];
  readonly requests: Request[];
}

const seen = vi.hoisted((): Seen => ({
  mutationFn: null,
  queryFn: null,
  onSuccess: null,
  invalidated: [],
  requests: [],
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: Pick<Seen, "mutationFn" | "onSuccess">) => {
    seen.mutationFn = options.mutationFn;
    seen.onSuccess = options.onSuccess;
    return {};
  },
  useQuery: (options: Pick<Seen, "queryFn">) => {
    seen.queryFn = options.queryFn;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => {
      seen.invalidated.push(queryKey);
      return Promise.resolve();
    },
  }),
}));

vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: (path: string, init: { method?: string }) =>
      seen.requests.push({ path, method: init.method }),
    get: (path: string) => seen.requests.push({ path, method: "GET" }),
  }),
}));

describe("reference data hooks (D-237)", () => {
  beforeEach(() => {
    seen.invalidated.length = 0;
    seen.requests.length = 0;
  });

  it("reads and writes through the CRM reference routes", () => {
    useReferenceData();
    seen.queryFn?.({ signal: undefined });
    useCreateLeadSource();
    seen.mutationFn?.({ name: "Wedding fair" });
    useUpdateLeadSource();
    seen.mutationFn?.({ id: ID, body: { isActive: false } });
    useUpdateServiceType();
    seen.mutationFn?.({ id: ID, body: { chargeable: true } });
    expect(seen.requests).toEqual([
      { path: "/crm/reference-data", method: "GET" },
      { path: "/crm/lead-sources", method: "POST" },
      { path: `/crm/lead-sources/${ID}`, method: "PATCH" },
      { path: `/crm/service-types/${ID}`, method: "PATCH" },
    ]);
  });

  it("refreshes every list that offers the same rows after a write", () => {
    useUpdateServiceType();
    seen.onSuccess?.();
    expect(seen.invalidated).toEqual([
      REFERENCE_DATA_QUERY_KEY,
      LEAD_SOURCES_QUERY_KEY,
      SERVICE_TYPES_QUERY_KEY,
      ASSISTANCE_SERVICES_QUERY_KEY,
      CONFIGURATIONS_QUERY_KEY,
    ]);
  });

  it("refreshes the questionnaire, the chargeable readers and the menu after their configuration writes", () => {
    useUpdateConfiguration();
    seen.onSuccess?.(null, { key: "crm.lead_questionnaire" });
    seen.onSuccess?.(null, { key: "consultancy.chargeable_services" });
    seen.onSuccess?.(null, { key: "feature.flags" });
    expect(seen.invalidated).toEqual([
      CONFIGURATIONS_QUERY_KEY,
      LEAD_QUESTIONNAIRE_QUERY_KEY,
      CONFIGURATIONS_QUERY_KEY,
      REFERENCE_DATA_QUERY_KEY,
      ASSISTANCE_SERVICES_QUERY_KEY,
      CONFIGURATIONS_QUERY_KEY,
      ME_QUERY_KEY,
    ]);
  });
});
