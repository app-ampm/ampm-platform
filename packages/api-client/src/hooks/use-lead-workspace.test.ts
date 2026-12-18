import {
  leadBulkAssignResponse,
  leadQuestionnaireTemplate,
  leadSourceList,
  leadView,
} from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  useBulkAssignLeads,
  useCreateLead,
  useLeadQuestionnaire,
  useLeadSources,
} from "./use-lead-workspace";
import { LEADS_QUERY_KEY, useLeads } from "./use-leads";

interface QueryOptions {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: { signal: AbortSignal }) => Promise<unknown>;
}

interface MutationOptions {
  readonly mutationFn: (body: unknown) => Promise<unknown>;
  readonly onSuccess: () => void;
}

interface Call {
  readonly path: string;
  readonly init?: { method: string; body: unknown; schema: unknown };
  readonly schema?: unknown;
}

interface Seen {
  query: QueryOptions | null;
  mutation: MutationOptions | null;
  list: ((cursor: string | undefined, signal: AbortSignal) => Promise<unknown>) | null;
  readonly calls: Call[];
  readonly invalidated: unknown[];
}

/** What each hook handed to TanStack, and every call it made on the client. */
const seen = vi.hoisted((): Seen => ({
  query: null,
  mutation: null,
  list: null,
  calls: [],
  invalidated: [],
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: QueryOptions) => {
    seen.query = options;
    return {};
  },
  useMutation: (options: MutationOptions) => {
    seen.mutation = options;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: (filter: { queryKey: unknown }) => seen.invalidated.push(filter.queryKey),
  }),
}));

vi.mock("./use-cursor-list", () => ({
  useCursorList: (
    _key: unknown,
    fetchPage: (cursor: string | undefined, signal: AbortSignal) => Promise<unknown>,
  ) => {
    seen.list = fetchPage;
    return {};
  },
}));

vi.mock("../provider", () => ({
  useApiClient: () => ({
    get: (path: string, schema: unknown) => {
      seen.calls.push({ path, schema });
      return Promise.resolve({});
    },
    request: (path: string, init: { method: string; body: unknown; schema: unknown }) => {
      seen.calls.push({ path, init });
      return Promise.resolve({});
    },
  }),
}));

const signal = new AbortController().signal;

describe("the lead workspace hooks (D-234)", () => {
  beforeEach(() => {
    seen.query = null;
    seen.mutation = null;
    seen.list = null;
    seen.calls.length = 0;
    seen.invalidated.length = 0;
  });

  it("reads the lead sources and the questionnaire template with their schemas", async () => {
    useLeadSources();
    await seen.query?.queryFn({ signal });
    useLeadQuestionnaire();
    await seen.query?.queryFn({ signal });
    expect(seen.calls).toEqual([
      { path: "/crm/lead-sources", schema: leadSourceList },
      { path: "/crm/lead-questionnaire", schema: leadQuestionnaireTemplate },
    ]);
  });

  it("creates a lead and bulk-assigns, refreshing every lead query", async () => {
    useCreateLead();
    await seen.mutation?.mutationFn({ name: "Asha", source: "call", phone: "9876500000" });
    seen.mutation?.onSuccess();
    useBulkAssignLeads();
    const bulk = { leadIds: ["a"], ownerUserId: null };
    await seen.mutation?.mutationFn(bulk);
    seen.mutation?.onSuccess();
    expect(seen.calls[0]).toMatchObject({
      path: "/crm/leads",
      init: { method: "POST", schema: leadView },
    });
    expect(seen.calls[1]).toEqual({
      path: "/crm/leads/bulk-assign",
      init: { method: "POST", body: bulk, schema: leadBulkAssignResponse },
    });
    expect(seen.invalidated).toEqual([LEADS_QUERY_KEY, LEADS_QUERY_KEY]);
  });

  it("sends the pipeline's new filters", async () => {
    useLeads({
      unassigned: "true",
      destinationId: "d1",
      weddingFrom: "2027-02-01",
      weddingTo: "2027-02-28",
    });
    await seen.list?.(undefined, signal);
    expect(seen.calls[0]?.path).toBe(
      "/crm/leads?unassigned=true&destinationId=d1&weddingFrom=2027-02-01&weddingTo=2027-02-28&limit=50",
    );
  });
});
