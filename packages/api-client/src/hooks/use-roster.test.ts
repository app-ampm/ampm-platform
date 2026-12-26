import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddShift,
  useChangeShift,
  useMoveShift,
  useRoster,
  useRosterLink,
  useSendTimes,
} from "./use-roster";

/* Who is where at a wedding (D-409): where each write goes, and what is read again after it. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const SHIFT = "0192f1a0-0000-7000-8000-0000000c0001";
const BASE = `/projects-admin/weddings/${PROJECT}/roster`;
const KEY = ["projects-admin", "weddings", PROJECT, "roster"];

interface Options {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  kept: [] as unknown[],
  asked: [] as string[],
  request: vi.fn(async (_path: string, _options: object) => ({ url: "/link" })),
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
    mediaUrl: (url: string) => `https://api.test${url}`,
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

describe("the roster's hooks", () => {
  it("reads all of a wedding's at once", async () => {
    const options = useOptionsOf(() => useRoster(PROJECT));
    await options.queryFn({});
    expect(seen.asked).toEqual([BASE]);
    expect(options.queryKey).toEqual(KEY);
  });

  it.each([
    ["puts somebody on", useAddShift, { role: "design" }, "POST", "/shifts", { role: "design" }],
    [
      "changes a shift",
      useChangeShift,
      { shiftId: SHIFT, change: { notes: null } },
      "PATCH",
      `/shifts/${SHIFT}`,
      { notes: null },
    ],
    [
      "says where one is",
      useMoveShift,
      { shiftId: SHIFT, move: { status: "cancelled", version: 2 } },
      "PUT",
      `/shifts/${SHIFT}/status`,
      { status: "cancelled", version: 2 },
    ],
    ["sends everyone their times", useSendTimes, undefined, "POST", "/sendings", undefined],
  ] as const)("%s, and keeps the answer", async (_name, useHook, given, method, path, body) => {
    const options = useOptionsOf(() => useHook(PROJECT));
    await options.mutationFn(given);
    const sent = seen.request.mock.calls[0];
    expect(sent?.[0]).toBe(`${BASE}${path}`);
    expect(sent?.[1]).toMatchObject({ method, ...(body ? { body } : {}) });
    options.onSuccess({ shifts: [] });
    expect(seen.kept).toEqual([[KEY, { shifts: [] }]]);
    options.onError();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it("mints a link to the paper, on the API's own address", async () => {
    const options = useOptionsOf(() => useRosterLink(PROJECT));
    await expect(options.mutationFn(undefined)).resolves.toEqual({ url: "https://api.test/link" });
    expect(seen.request.mock.calls[0]?.[0]).toBe(`${BASE}/link`);
  });
});
