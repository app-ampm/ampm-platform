import type { WeddingProjectStaffView } from "@ampm/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useMoveWedding, type WeddingMove } from "./use-wedding-status";

/* Where a wedding stands, moved by the team (D-307): what is sent, and what is read again after. */

const PROJECT_ID = "0192f1a0-0000-7000-8000-0000000a0001";
const KEY = ["projects-admin", "weddings"];

interface Options {
  readonly mutationFn: (move: WeddingMove) => Promise<unknown>;
  readonly onSuccess: (wedding: Pick<WeddingProjectStaffView, "status">) => void;
  readonly onError: () => void;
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
    invalidateQueries: (filter: { queryKey: unknown }) => seen.invalidated.push(filter.queryKey),
    setQueryData: (...set: unknown[]) => seen.cached.push(set),
  }),
}));
vi.mock("../provider", () => ({ useApiClient: () => ({ request: seen.request }) }));

function useOptions(): Options {
  useMoveWedding(PROJECT_ID);
  return seen.options as Options;
}

afterEach(() => {
  seen.invalidated = [];
  seen.cached = [];
  seen.request.mockClear();
});

describe("useMoveWedding", () => {
  it("sends the hold's reason and message, and nothing with the other two", async () => {
    const { mutationFn } = useOptions();
    const hold = { reason: "Waiting for a payment", clientMessage: "Back soon" };
    await mutationFn({ verb: "hold", ...hold });
    await mutationFn({ verb: "start-planning" });
    await mutationFn({ verb: "resume" });
    const back = { from: "live", reason: "Pressed by mistake" } as const;
    await mutationFn({ verb: "take-back", ...back });
    await mutationFn({ verb: "start-closing" });
    await mutationFn({ verb: "close" });
    await mutationFn({ verb: "reopen", reason: "One more bill came" });
    const path = `/projects-admin/weddings/${PROJECT_ID}`;
    expect(seen.request.mock.calls).toMatchObject([
      [`${path}/hold`, { method: "POST", body: hold }],
      [`${path}/start-planning`, { method: "POST", body: {} }],
      [`${path}/resume`, { method: "POST", body: {} }],
      [`${path}/take-back`, { method: "POST", body: back }],
      [`${path}/start-closing`, { method: "POST", body: {} }],
      [`${path}/close`, { method: "POST", body: {} }],
      [`${path}/reopen`, { method: "POST", body: { reason: "One more bill came" } }],
    ]);
  });

  it("shows the wedding as answered, and counts and lists it again", () => {
    useOptions().onSuccess({ status: "on_hold" });
    expect(seen.cached).toEqual([[[...KEY, PROJECT_ID], { status: "on_hold" }]]);
    expect(seen.invalidated).toEqual([
      [...KEY, "list"],
      [...KEY, "counts"],
      ["tasks", "late"],
      [...KEY, PROJECT_ID, "closing-list"],
      [...KEY, PROJECT_ID, "archiving"],
    ]);
  });

  it("reads the wedding again when it is refused: someone may have moved it first", () => {
    useOptions().onError();
    expect(seen.invalidated).toEqual([[...KEY, PROJECT_ID]]);
  });
});
