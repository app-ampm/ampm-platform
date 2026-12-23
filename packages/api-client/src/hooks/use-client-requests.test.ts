import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAskAmpm,
  useClientRequest,
  useClientRequestCounts,
  useClientRequestMessages,
  useClientRequests,
  useReplyToRequest,
  useWithdrawRequest,
} from "./use-client-requests";

/* What a family asks of AMPM (D-320): what is asked for, what is sent, and what is read again after. */

const ID = "0192f1a0-0000-7000-8000-0000000f0001";
const WEDDING = "0192f1a0-0000-7000-8000-0000000f0002";
const LAST = "0192f1a0-0000-7000-8000-0000000f0003";
const KEY = ["client-requests"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onSettled: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  invalidated: [] as unknown[],
  cached: [] as unknown[],
  sent: [] as unknown[][],
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => {
  const read = (options: unknown) => {
    seen.query = options;
    return {};
  };
  return {
    useQuery: read,
    useInfiniteQuery: read,
    useMutation: (options: unknown) => {
      seen.mutation = options;
      return {};
    },
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
      setQueryData: (...set: unknown[]) => seen.cached.push(set),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: async (path: string, { schema: _schema, ...rest }: { schema: unknown }) => {
      seen.sent.push([path, rest]);
      return { id: ID };
    },
    get: async (path: string) => {
      seen.asked.push(path);
      return {};
    },
  }),
}));

function useMutationOf(useHook: () => unknown): Mutation {
  useHook();
  return seen.mutation as Mutation;
}
function useQueryOf(useHook: () => unknown): Query {
  useHook();
  return seen.query as Query;
}

afterEach(() => {
  Object.assign(seen, { invalidated: [], cached: [], sent: [], asked: [] });
});

describe("reading what the family asked", () => {
  it.each([
    ["what is open", () => useClientRequests({ state: "open" }), "?state=open", {}],
    ["one wedding's", () => useClientRequests({ projectId: WEDDING }), `?projectId=${WEDDING}`, {}],
    [
      "the page after one",
      () => useClientRequests({ state: "settled" }),
      `?state=settled&cursor=${LAST}`,
      { pageParam: LAST },
    ],
    ["the counts", () => useClientRequestCounts(), "/counts", {}],
    ["one of them", () => useClientRequest(ID), `/${ID}`, {}],
    ["its thread", () => useClientRequestMessages(ID), `/${ID}/messages`, {}],
  ])("asks for %s under one key", async (_what, useHook, path, context) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn(context);
    expect(seen.asked).toEqual([`/client-requests${path}`]);
    expect(queryKey.slice(0, 1)).toEqual(KEY);
  });

  it("asks nothing for somebody with no wedding", () => {
    expect(useQueryOf(() => useClientRequestCounts({ enabled: false })).enabled).toBe(false);
    expect(useQueryOf(() => useClientRequests({}, { enabled: false })).enabled).toBe(false);
  });
});

describe("asking, writing back and taking back", () => {
  it("sends a new one, keeps it for its page, and reads the lists again", async () => {
    const body = { projectId: WEDDING, requestType: "question", description: "Is there parking?" };
    const { mutationFn, onSuccess } = useMutationOf(() => useAskAmpm());
    const answer = await mutationFn(body);
    expect(seen.sent).toEqual([["/client-requests", { method: "POST", body }]]);
    onSuccess(answer);
    expect(seen.cached).toEqual([[[...KEY, ID], answer]]);
    expect(seen.invalidated).toEqual([KEY]);
  });

  it.each([
    [
      "writes back",
      () => useReplyToRequest(ID),
      "Two songs, about eight minutes",
      ["messages", { method: "POST", body: { body: "Two songs, about eight minutes" } }],
    ],
    ["takes one back", () => useWithdrawRequest(ID), undefined, ["withdraw", { method: "POST" }]],
  ] as const)(
    "%s, and reads it all again even when it was refused",
    async (_what, useHook, given, [path, options]) => {
      const { mutationFn, onSettled } = useMutationOf(useHook);
      await mutationFn(given);
      expect(seen.sent).toEqual([[`/client-requests/${ID}/${path}`, options]]);
      onSettled();
      expect(seen.invalidated).toEqual([KEY]);
    },
  );
});
