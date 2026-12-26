import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useClosingStatement,
  useClosingStatementLink,
  useFinalAccount,
  useMoveFinalAccount,
  useTeamClosingStatement,
} from "./use-final-account";

/* What a wedding came to in the end (D-426): where it is read and moved, and that every press mints a link of its own. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const ACCOUNT = `/projects-admin/weddings/${PROJECT}/final-account`;
const FAMILY = `/projects/weddings/${PROJECT}/closing-statement`;
const KEY = ["projects-admin", "weddings", PROJECT, "final-account"];

interface Options {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly staleTime?: number;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  kept: [] as unknown[],
  asked: [] as string[],
  request: vi.fn(async (_path: string, _options: object) => ({ url: "/media/statement" })),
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
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
      setQueryData: (...given: unknown[]) => seen.kept.push(given),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    mediaUrl: (url: string) => `https://api.example.com${url}`,
    get: async (path: string) => seen.asked.push(path),
  }),
}));

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.invalidated = [];
  seen.kept = [];
  seen.asked = [];
  seen.request.mockClear();
});

describe("the hooks of a wedding's final account", () => {
  it("reads the account again at each opening, and what a family has of it", async () => {
    const account = useOptionsOf(() => useFinalAccount(PROJECT));
    await account.queryFn({});
    expect(account).toMatchObject({ queryKey: KEY, staleTime: 0, enabled: true });
    const family = useOptionsOf(() => useClosingStatement(PROJECT, { enabled: false }));
    await family.queryFn({});
    expect(family.enabled).toBe(false);
    expect(seen.asked).toEqual([ACCOUNT, FAMILY]);
  });

  it("moves the account, keeps the answer, and reads it again when refused", async () => {
    const move = useOptionsOf(() => useMoveFinalAccount(PROJECT));
    const body = { status: "draft", version: 2, reason: "The flowers are twice in it" };
    await move.mutationFn(body);
    expect(seen.request.mock.calls).toMatchObject([[`${ACCOUNT}/status`, { method: "PUT", body }]]);
    move.onSuccess({ status: "draft" });
    expect(seen.kept).toEqual([[KEY, { status: "draft" }]]);
    move.onError();
    // One item of the closing list is the account, so a move of it has the list read again.
    expect(seen.invalidated).toEqual([[...KEY.slice(0, 3), "closing-list"], KEY]);
  });

  it("mints a link per press, for the team and for the family", async () => {
    const team = useOptionsOf(() => useTeamClosingStatement(PROJECT));
    expect(await team.mutationFn()).toEqual({ url: "https://api.example.com/media/statement" });
    await useOptionsOf(() => useClosingStatementLink(PROJECT)).mutationFn();
    expect(seen.request.mock.calls).toMatchObject([
      [`${ACCOUNT}/statement/link`, { method: "POST" }],
      [`${FAMILY}/link`, { method: "POST" }],
    ]);
  });
});
