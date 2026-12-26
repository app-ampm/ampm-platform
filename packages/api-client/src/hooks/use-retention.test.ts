import { afterEach, describe, expect, it, vi } from "vitest";

import { useApproveRetention, useKeepLonger, useRetentionProposals } from "./use-retention";

/* What was kept long enough (AC-27.3, D-395): where each answer goes, and what is read again after it. */

interface Mutation {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSettled?: () => void;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  asked: [] as string[],
  again: [] as unknown[],
  request: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return {
    useQuery: keep,
    useMutation: keep,
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.again.push(queryKey),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => {
      seen.asked.push(path);
    },
  }),
}));

function useOptionsOf<Options>(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.asked = [];
  seen.again = [];
  seen.request.mockClear();
});

describe("what was kept long enough", () => {
  it("is read, and forgotten with the page", async () => {
    const { queryFn, gcTime } = useOptionsOf<{
      queryFn: (context: object) => Promise<unknown>;
      gcTime: number;
    }>(useRetentionProposals);
    await queryFn({});
    expect([seen.asked, gcTime]).toEqual([["/admin/retention"], 0]);
  });

  it("goes on a yes, and then every list that may have shown it is read again", async () => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(useApproveRetention);
    await mutationFn({ ids: ["p1"] });
    const sent = expect.objectContaining({ method: "POST", body: { ids: ["p1"] } });
    expect(seen.request).toHaveBeenCalledWith("/admin/retention/approve", sent);
    onSettled?.();
    expect(seen.again).toHaveLength(4);
  });

  it("stays longer for a reason", async () => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(useKeepLonger);
    const body = { ids: ["p1"], days: 90, reason: "The hotel asked us to wait" };
    await mutationFn(body);
    const sent = expect.objectContaining({ method: "POST", body });
    expect(seen.request).toHaveBeenCalledWith("/admin/retention/keep", sent);
    onSettled?.();
    expect(seen.again).toEqual([["admin", "retention"]]);
  });
});
