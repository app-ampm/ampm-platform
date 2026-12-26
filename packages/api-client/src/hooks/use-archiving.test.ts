import { afterEach, describe, expect, it, vi } from "vitest";

import { useChangeArchiving, usePastWeddings, useWeddingArchiving } from "./use-archiving";

/* What becomes of a closed wedding (D-429), as the team changes it and as its family is told where it went. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const TEAM = `/projects-admin/weddings/${PROJECT}`;
const KEY = ["projects-admin", "weddings", PROJECT, "archiving"];

interface Options {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  kept: [] as unknown[],
  asked: [] as string[],
  me: null as unknown,
  request: vi.fn(async (_path: string, _options: object) => ({})),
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
vi.mock("./use-me", () => ({ useMe: () => ({ data: seen.me }) }));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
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

describe("what becomes of a closed wedding", () => {
  it("is read, and changed one step at a time, with the list that says until when", async () => {
    const read = useOptionsOf(() => useWeddingArchiving(PROJECT));
    await read.queryFn({});
    expect([read.queryKey, seen.asked]).toEqual([KEY, [`${TEAM}/archiving`]]);

    const change = useOptionsOf(() => useChangeArchiving(PROJECT));
    await change.mutationFn({ step: "ask" });
    await change.mutationFn({ step: "refuse", reason: "One bill is open" });
    expect(seen.request.mock.calls).toMatchObject([
      [`${TEAM}/archiving/ask`, { method: "POST", body: {} }],
      [`${TEAM}/archiving/refuse`, { method: "POST", body: { reason: "One bill is open" } }],
    ]);
    change.onSuccess("answer");
    expect(seen.kept).toEqual([[KEY, "answer"]]);
    change.onError();
    expect(seen.invalidated).toEqual([[...KEY.slice(0, 3), "closing-list"], KEY]);
  });

  it.each([
    ["a client", "client", ["weddings", "wedding_day"], true],
    ["a client while the wedding day is off", "client", ["weddings"], false],
    ["one of the team", "staff", ["weddings", "wedding_day"], false],
  ])("asks for the weddings that are over for %s", async (_who, type, features, enabled) => {
    seen.me = { principal: { type }, features };
    const past = useOptionsOf(() => usePastWeddings());
    expect(past.enabled).toBe(enabled);
    await past.queryFn({});
    expect(seen.asked).toEqual(["/projects/past-weddings"]);
  });
});
