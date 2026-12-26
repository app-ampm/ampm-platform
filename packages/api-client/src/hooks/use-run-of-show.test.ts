import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddCue,
  useChangeCue,
  useMoveCue,
  useRemoveCue,
  useRunOfShow,
  useRunOfShowLink,
  useSendRunOfShow,
  useShiftCues,
  useTakeProgramme,
} from "./use-run-of-show";

/* What happens when at a function (D-407): where each write goes, and what is read again after it. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const FUNCTION = "0192f1a0-0000-7000-8000-0000000b0001";
const CUE = "0192f1a0-0000-7000-8000-0000000c0001";
const BASE = `/projects-admin/weddings/${PROJECT}/run-of-show`;
const KEY = ["projects-admin", "weddings", PROJECT, "run-of-show"];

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

describe("the run of show's hooks", () => {
  it("reads all of a wedding's at once", async () => {
    const options = useOptionsOf(() => useRunOfShow(PROJECT));
    await options.queryFn({});
    expect(seen.asked).toEqual([BASE]);
    expect(options.queryKey).toEqual(KEY);
  });

  it.each([
    ["adds a moment", useAddCue, { title: "Doors" }, "POST", "/cues", { title: "Doors" }],
    [
      "changes one",
      useChangeCue,
      { cueId: CUE, change: { notes: null } },
      "PATCH",
      `/cues/${CUE}`,
      { notes: null },
    ],
    [
      "says where one is",
      useMoveCue,
      { cueId: CUE, move: { status: "done", version: 2 } },
      "PUT",
      `/cues/${CUE}/status`,
      { status: "done", version: 2 },
    ],
    ["takes one off", useRemoveCue, CUE, "DELETE", `/cues/${CUE}`, undefined],
    [
      "takes the programme",
      useTakeProgramme,
      FUNCTION,
      "POST",
      `/functions/${FUNCTION}/from-programme`,
      undefined,
    ],
    [
      "moves the times",
      useShiftCues,
      { functionId: FUNCTION, shift: { minutes: 15 } },
      "POST",
      `/functions/${FUNCTION}/shift`,
      { minutes: 15 },
    ],
    [
      "sends it to the crew",
      useSendRunOfShow,
      FUNCTION,
      "POST",
      `/functions/${FUNCTION}/versions`,
      undefined,
    ],
  ] as const)("%s, and keeps the answer", async (_name, useHook, given, method, path, body) => {
    const options = useOptionsOf(() => useHook(PROJECT));
    await options.mutationFn(given);
    const sent = seen.request.mock.calls[0];
    expect(sent?.[0]).toBe(`${BASE}${path}`);
    expect(sent?.[1]).toMatchObject({ method, ...(body ? { body } : {}) });
    options.onSuccess({ functions: [] });
    expect(seen.kept).toEqual([[KEY, { functions: [] }]]);
    options.onError();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it("mints a link to the paper, on the API's own address", async () => {
    const options = useOptionsOf(() => useRunOfShowLink(PROJECT));
    await expect(options.mutationFn(FUNCTION)).resolves.toEqual({ url: "https://api.test/link" });
    expect(seen.request.mock.calls[0]?.[0]).toBe(`${BASE}/functions/${FUNCTION}/link`);
  });
});
