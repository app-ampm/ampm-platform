import { afterEach, describe, expect, it, vi } from "vitest";

import { useMoveFunction, type FunctionMove } from "./use-day-moves";

/* A function live, over, and back (D-419): what is sent, and what is read again after. */

const PROJECT_ID = "0192f1a0-0000-7000-8000-0000000a0001";
const functionId = "0192f1a0-0000-7000-8000-0000000b0001";

interface Options {
  readonly mutationFn: (move: FunctionMove) => Promise<unknown>;
  readonly onSuccess: (readiness: object) => void;
}
interface Filter {
  readonly queryKey: readonly unknown[];
  readonly predicate?: (query: { readonly queryKey: readonly unknown[] }) => boolean;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  cached: [] as unknown[],
  request: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: unknown) => {
    seen.options = options;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: (filter: unknown) => seen.invalidated.push(filter),
    setQueryData: (...set: unknown[]) => seen.cached.push(set),
  }),
}));
vi.mock("../provider", () => ({ useApiClient: () => ({ request: seen.request }) }));

function useOptions(): Options {
  useMoveFunction(PROJECT_ID);
  return seen.options as Options;
}

afterEach(() => {
  seen.invalidated = [];
  seen.cached = [];
  seen.request.mockClear();
});

describe("useMoveFunction", () => {
  it("sends nothing with a step forward, and where from and why with a step back", async () => {
    const { mutationFn } = useOptions();
    const back = { from: "live", reason: "Pressed by mistake" } as const;
    await mutationFn({ functionId, verb: "go-live" });
    await mutationFn({ functionId, verb: "take-back", ...back });
    const path = `/projects-admin/weddings/${PROJECT_ID}/functions/${functionId}`;
    expect(seen.request.mock.calls).toMatchObject([
      [`${path}/go-live`, { method: "POST", body: {} }],
      [`${path}/take-back`, { method: "POST", body: back }],
    ]);
  });

  it("puts the answer on the page, and reads the rest of the wedding again but not that", () => {
    const readiness = { functions: [], people: [] };
    useOptions().onSuccess(readiness);
    const key = ["projects-admin", "weddings", PROJECT_ID, "readiness"];
    expect(seen.cached).toEqual([[key, readiness]]);
    const [filter] = seen.invalidated as Filter[];
    expect(filter?.queryKey).toEqual(["projects-admin", "weddings"]);
    expect(filter?.predicate?.({ queryKey: key })).toBe(false);
    expect(filter?.predicate?.({ queryKey: key.slice(0, 3) })).toBe(true);
  });
});
