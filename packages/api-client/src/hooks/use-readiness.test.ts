import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddCheck,
  useAnswerException,
  useAskException,
  useChangeCheck,
  useChecklistTemplate,
  useMarkCheck,
  useReadiness,
  useRemoveCheck,
  useSaveChecklistTemplate,
  useStartReadiness,
  useTakeBackException,
} from "./use-readiness";

/* The checks before a wedding's functions (D-401 to D-404): where each write goes, and what is read again after it. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const FN = "0192f1a0-0000-7000-8000-0000000b0001";
const CHECK = "0192f1a0-0000-7000-8000-0000000c0001";
const BASE = `/projects-admin/weddings/${PROJECT}/readiness`;
const ONE = `${BASE}/checks/${CHECK}`;
const KEY = ["projects-admin", "weddings", PROJECT, "readiness"];
const FUNCTIONS = ["projects-admin", "weddings", PROJECT, "functions"];
const LATE = ["tasks", "late"];
const TEMPLATE = "/admin/checklists/function-readiness";
const TEMPLATE_KEY = ["admin", "checklists", "function-readiness"];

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

describe("the checks before a wedding's functions", () => {
  it("are read under the wedding", async () => {
    const { queryKey, queryFn } = useOptionsOf(() => useReadiness(PROJECT));
    await queryFn({});
    expect(queryKey).toEqual(KEY);
    expect(seen.asked).toEqual([BASE]);
  });

  const check = { title: "Generator here" };
  const mark = { status: "done", version: 2 };
  it.each([
    ["start", () => useStartReadiness(PROJECT), {}, "POST", BASE, {}],
    [
      "add",
      () => useAddCheck(PROJECT),
      { functionId: FN, check },
      "POST",
      `${BASE}/functions/${FN}/checks`,
      check,
    ],
    [
      "change",
      () => useChangeCheck(PROJECT),
      { checkId: CHECK, change: check },
      "PATCH",
      ONE,
      check,
    ],
    ["remove", () => useRemoveCheck(PROJECT), CHECK, "DELETE", ONE, undefined],
    ["mark", () => useMarkCheck(PROJECT), { checkId: CHECK, mark }, "PUT", `${ONE}/status`, mark],
    [
      "ask",
      () => useAskException(PROJECT),
      { checkId: CHECK, wish: mark },
      "POST",
      `${ONE}/exception`,
      mark,
    ],
    [
      "answer",
      () => useAnswerException(PROJECT),
      { checkId: CHECK, answer: mark },
      "PUT",
      `${ONE}/exception/answer`,
      mark,
    ],
    [
      "take back",
      () => useTakeBackException(PROJECT),
      CHECK,
      "DELETE",
      `${ONE}/exception`,
      undefined,
    ],
  ])("%s at its own address", async (_what, useHook, given, method, path, body) => {
    await useOptionsOf(useHook).mutationFn(given);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method }));
    expect(seen.request.mock.calls[0]?.[1]).toHaveProperty("schema");
    const [, sent] = seen.request.mock.calls[0] ?? [];
    expect(sent).toMatchObject(body === undefined ? {} : { body });
  });

  it("keep the answer, and have the functions and what is late read again", () => {
    const { onSuccess, onError } = useOptionsOf(() => useMarkCheck(PROJECT));
    const answer = { functions: [], people: [] };
    onSuccess(answer);
    expect(seen.kept).toEqual([[KEY, answer]]);
    expect(seen.invalidated).toEqual([FUNCTIONS, expect.arrayContaining(LATE.slice(1))]);
    seen.invalidated = [];
    onError();
    expect(seen.invalidated).toEqual([KEY]);
  });
});

describe("AMPM's own list of them", () => {
  it("is read and written whole", async () => {
    const read = useOptionsOf(() => useChecklistTemplate());
    await read.queryFn({});
    expect(read.queryKey).toEqual(TEMPLATE_KEY);
    expect(seen.asked).toEqual([TEMPLATE]);
    const save = useOptionsOf(() => useSaveChecklistTemplate());
    await save.mutationFn({ items: [] });
    expect(seen.request).toHaveBeenCalledWith(
      TEMPLATE,
      expect.objectContaining({ method: "PUT", body: { items: [] } }),
    );
    save.onSuccess({ items: [] });
    expect(seen.kept).toEqual([[TEMPLATE_KEY, { items: [] }]]);
  });
});
