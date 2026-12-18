import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  RECONCILIATION_QUERY_KEY,
  useReconciliationItems,
  useResolveReconciliationItem,
  useRunReconciliation,
} from "./use-payment-reconciliation";

const ITEM = "0192f1a0-0000-7000-8000-0000000e0001";

interface Seen {
  mutationFn: ((variables: unknown) => unknown) | null;
  onSettled: (() => void) | null;
  pageFn: ((cursor: string | undefined, signal: undefined) => unknown) | null;
  readonly invalidated: unknown[];
  readonly requests: { path: string; method: string | undefined; body?: unknown }[];
}

const seen = vi.hoisted((): Seen => ({
  mutationFn: null,
  onSettled: null,
  pageFn: null,
  invalidated: [],
  requests: [],
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: Pick<Seen, "mutationFn" | "onSettled">) => {
    seen.mutationFn = options.mutationFn;
    seen.onSettled = options.onSettled;
    return {};
  },
  useQuery: () => ({}),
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
    request: (path: string, init: { method?: string; body?: unknown }) =>
      seen.requests.push({ path, method: init.method, body: init.body }),
    get: (path: string) => seen.requests.push({ path, method: "GET" }),
  }),
}));

describe("payment reconciliation hooks (D-239)", () => {
  beforeEach(() => {
    seen.invalidated.length = 0;
    seen.requests.length = 0;
  });

  it("lists items with the filters and the cursor", () => {
    useReconciliationItems({ status: "resolved", kind: "differs" });
    void seen.pageFn?.("c1", undefined);
    expect(seen.requests[0]?.path).toBe(
      "/crm/reconciliation/items?limit=50&status=resolved&kind=differs&cursor=c1",
    );
  });

  it("resolves an item with its note, then refreshes reconciliation", () => {
    useResolveReconciliationItem();
    void seen.mutationFn?.({ id: ITEM, note: "Discount agreed" });
    seen.onSettled?.();
    expect(seen.requests[0]).toEqual({
      path: `/crm/reconciliation/items/${ITEM}/resolve`,
      method: "POST",
      body: { note: "Discount agreed" },
    });
    expect(seen.invalidated).toEqual([RECONCILIATION_QUERY_KEY]);
  });

  it("runs reconciliation now", () => {
    useRunReconciliation();
    void seen.mutationFn?.(undefined);
    expect(seen.requests[0]).toMatchObject({ path: "/crm/reconciliation/run", method: "POST" });
  });
});
