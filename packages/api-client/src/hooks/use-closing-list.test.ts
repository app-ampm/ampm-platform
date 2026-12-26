import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAnswerClosingLeave,
  useAskClosingLeave,
  useClosingList,
  useTakeBackClosingLeave,
  useTickClosing,
} from "./use-closing-list";

/* The closing list of a wedding (D-427): where each change of an item goes, and that its answer is the list. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const LIST = `/projects-admin/weddings/${PROJECT}/closing-list`;
const KEY = ["projects-admin", "weddings", PROJECT, "closing-list"];

interface Options {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly staleTime?: number;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  kept: [] as unknown[],
  asked: [] as string[],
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

describe("the hooks of a wedding's closing list", () => {
  it("reads it again at each opening", async () => {
    const { queryKey, queryFn, staleTime } = useOptionsOf(() => useClosingList(PROJECT));
    await queryFn({});
    expect(seen.asked).toEqual([LIST]);
    expect({ queryKey, staleTime }).toEqual({ queryKey: KEY, staleTime: 0 });
  });

  it("ticks an item, asks to leave it out, answers that, and takes it back", async () => {
    const [ticked, ask] = [
      { isTicked: true, version: 1 },
      { reason: "Nobody claims it", cover: "The hotel keeps it", version: 1 },
    ];
    const answer = { isAllowed: true, answer: "Fine", version: 2 };
    const key = "lost_and_found";
    await useOptionsOf(() => useTickClosing(PROJECT)).mutationFn({ key, ...ticked });
    await useOptionsOf(() => useAskClosingLeave(PROJECT)).mutationFn({ key, ...ask });
    await useOptionsOf(() => useAnswerClosingLeave(PROJECT)).mutationFn({ key, ...answer });
    await useOptionsOf(() => useTakeBackClosingLeave(PROJECT)).mutationFn({ key });
    expect(seen.request.mock.calls).toMatchObject([
      [`${LIST}/${key}`, { method: "PUT", body: ticked }],
      [`${LIST}/${key}/exception`, { method: "POST", body: ask }],
      [`${LIST}/${key}/exception/answer`, { method: "POST", body: answer }],
      [`${LIST}/${key}/exception`, { method: "DELETE" }],
    ]);
    expect(seen.request.mock.calls[3]?.[1]).not.toHaveProperty("body");
  });

  it("keeps the list it is answered with, and reads it again once a change is refused", () => {
    const { onSuccess, onError } = useOptionsOf(() => useTickClosing(PROJECT));
    const list = { items: [], settled: 0 };
    onSuccess(list);
    onError();
    expect(seen.kept).toEqual([[KEY, list]]);
    expect(seen.invalidated).toEqual([KEY]);
  });
});
