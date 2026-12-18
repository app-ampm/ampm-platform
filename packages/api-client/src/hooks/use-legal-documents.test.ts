import { beforeEach, describe, expect, it, vi } from "vitest";

import { CONFIGURATIONS_QUERY_KEY } from "./use-configurations";
import { LEGAL_CONSENT_QUERY_KEY } from "./use-legal-consent";
import {
  LEGAL_DOCUMENTS_QUERY_KEY,
  useCreateLegalDocument,
  useLegalDocuments,
  usePublishLegalDocument,
  useUpdateLegalDocument,
} from "./use-legal-documents";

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

describe("legal document hooks (D-242)", () => {
  beforeEach(() => {
    seen.invalidated.length = 0;
    seen.requests.length = 0;
  });

  it("reads, drafts, changes and publishes through the admin legal routes", () => {
    useLegalDocuments();
    seen.queryFn?.({ signal: undefined });
    useCreateLegalDocument();
    seen.mutationFn?.({ kind: "terms", version: "2027-01", body: "Terms" });
    useUpdateLegalDocument();
    seen.mutationFn?.({ id: ID, body: { version: "2027-02", body: "Terms" } });
    usePublishLegalDocument();
    seen.mutationFn?.(ID);
    expect(seen.requests).toEqual([
      { path: "/admin/legal-documents", method: "GET" },
      { path: "/admin/legal-documents", method: "POST" },
      { path: `/admin/legal-documents/${ID}`, method: "PATCH" },
      { path: `/admin/legal-documents/${ID}/publish`, method: "POST" },
    ]);
  });

  it("refreshes the list, the configuration and the person's own consent after a publish", () => {
    usePublishLegalDocument();
    seen.onSuccess?.();
    expect(seen.invalidated).toEqual([
      LEGAL_DOCUMENTS_QUERY_KEY,
      CONFIGURATIONS_QUERY_KEY,
      LEGAL_CONSENT_QUERY_KEY,
    ]);
  });
});
