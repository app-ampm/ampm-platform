import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  DOCUMENTS_ADMIN_QUERY_KEY,
  useDocumentAdmin,
  useDocumentsAdmin,
  useRevokeDocumentLink,
} from "./use-documents-admin";

const DOC = "0192f1a0-0000-7000-8000-0000000d0001";
const LINK = "0192f1a0-0000-7000-8000-0000000d0002";

interface Seen {
  mutationFn: ((variables: unknown) => unknown) | null;
  queryFn: ((context: { signal: undefined }) => unknown) | null;
  onSettled: (() => void) | null;
  pageFn: ((cursor: string | undefined, signal: undefined) => unknown) | null;
  enabled: boolean | undefined;
  readonly invalidated: unknown[];
  readonly requests: { path: string; method: string | undefined }[];
}

const seen = vi.hoisted((): Seen => ({
  mutationFn: null,
  queryFn: null,
  onSettled: null,
  pageFn: null,
  enabled: undefined,
  invalidated: [],
  requests: [],
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: Pick<Seen, "mutationFn" | "onSettled">) => {
    seen.mutationFn = options.mutationFn;
    seen.onSettled = options.onSettled;
    return {};
  },
  useQuery: (options: Pick<Seen, "queryFn" | "enabled">) => {
    seen.queryFn = options.queryFn;
    seen.enabled = options.enabled;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => {
      seen.invalidated.push(queryKey);
      return Promise.resolve();
    },
  }),
}));

vi.mock("./use-cursor-list", () => ({
  useCursorList: (_key: unknown, fetchPage: Seen["pageFn"]) => {
    seen.pageFn = fetchPage;
    return {};
  },
}));

vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: (path: string, init: { method?: string }) =>
      seen.requests.push({ path, method: init.method }),
    get: (path: string) => seen.requests.push({ path, method: "GET" }),
  }),
}));

describe("documents admin hooks (D-238)", () => {
  beforeEach(() => {
    seen.invalidated.length = 0;
    seen.requests.length = 0;
  });

  it("lists with only the filters set, and pages with the cursor", () => {
    useDocumentsAdmin({ ownerType: "hotel", q: "menu" });
    void seen.pageFn?.("abc", undefined);
    expect(seen.requests[0]?.path).toBe(
      "/documents-admin/documents?ownerType=hotel&q=menu&cursor=abc&limit=50",
    );
  });

  it("reads a file only once one is chosen", () => {
    useDocumentAdmin(null);
    expect(seen.enabled).toBe(false);
    useDocumentAdmin(DOC);
    void seen.queryFn?.({ signal: undefined });
    expect(seen.requests[0]?.path).toBe(`/documents-admin/documents/${DOC}`);
  });

  it("revokes a link and refreshes the documents", () => {
    useRevokeDocumentLink(DOC);
    void seen.mutationFn?.(LINK);
    expect(seen.requests[0]).toEqual({
      path: `/documents-admin/documents/${DOC}/links/${LINK}/revoke`,
      method: "POST",
    });
    seen.onSettled?.();
    expect(seen.invalidated).toEqual([DOCUMENTS_ADMIN_QUERY_KEY]);
  });
});
