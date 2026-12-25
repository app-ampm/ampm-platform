import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddJourney,
  useCancelJourney,
  useChangeJourney,
  useHomesWithoutTravel,
  useHouseholdTravel,
  useWeddingTravel,
} from "./use-travel";

/* How the guests come and go home (D-386): where each is asked for and kept, and what a change has read again. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000f0001";
const HOME = "0192f1a0-0000-7000-8000-0000000f0002";
const JOURNEY = "0192f1a0-0000-7000-8000-0000000f0003";
const TRAVEL = `/projects-admin/weddings/${WEDDING}/travel`;
const KEY = ["projects-admin", "weddings", WEDDING, "travel"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSettled: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  again: [] as unknown[],
  dropped: [] as unknown[],
  asked: [] as string[],
  request: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return {
    keepPreviousData: () => undefined,
    useQuery: keep,
    useInfiniteQuery: keep,
    useMutation: keep,
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.again.push(queryKey),
      removeQueries: (which: unknown) => seen.dropped.push(which),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => {
      seen.asked.push(path);
      return { items: [], nextCursor: null };
    },
  }),
}));

function useOptionsOf<Options>(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.again = [];
  seen.dropped = [];
  seen.asked = [];
  seen.request.mockClear();
});

describe("what is read", () => {
  it.each([
    ["the wedding's travel", () => useWeddingTravel(WEDDING), TRAVEL, ["all"]],
    [
      "who has not said how they go home",
      () => useHomesWithoutTravel(WEDDING, { direction: "departure", search: "rao" }),
      `${TRAVEL}/waiting?direction=departure&search=rao`,
      ["waiting", { direction: "departure", search: "rao" }],
    ],
    [
      "all who have not said how they come",
      () => useHomesWithoutTravel(WEDDING, { direction: "arrival" }),
      `${TRAVEL}/waiting?direction=arrival`,
      ["waiting", { direction: "arrival" }],
    ],
    [
      "one household's journeys",
      () => useHouseholdTravel(WEDDING, HOME),
      `${TRAVEL}/homes/${HOME}`,
      ["homes", HOME],
    ],
  ])("asks for %s at its own address, under one key", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useOptionsOf<Query>(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual([...KEY, ...key]);
  });

  it("asks for nothing its reader may not have", () => {
    const off = { enabled: false };
    expect(useOptionsOf<Query>(() => useWeddingTravel(WEDDING, off)).enabled).toBe(false);
    expect(useOptionsOf<Query>(() => useHouseholdTravel(WEDDING, HOME, off)).enabled).toBe(false);
  });
});

describe("what is changed", () => {
  const change = { time: "10:40" };
  it.each([
    ["writes one down", () => useAddJourney(WEDDING), change, "POST", "", change],
    [
      "changes one",
      () => useChangeJourney(WEDDING),
      { journeyId: JOURNEY, change },
      "PATCH",
      `/${JOURNEY}`,
      change,
    ],
    [
      "calls one off",
      () => useCancelJourney(WEDDING),
      JOURNEY,
      "POST",
      `/${JOURNEY}/cancel`,
      undefined,
    ],
  ])("%s, and has the travel read again", async (_what, useHook, given, method, path, body) => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(useHook);
    await mutationFn(given);
    const sent = expect.objectContaining({ method, ...(body && { body }) });
    expect(seen.request).toHaveBeenCalledWith(`${TRAVEL}${path}`, sent);
    onSettled();
    expect(seen.again).toEqual([KEY]);
    // A form opened next must not begin from who travelled before.
    expect(seen.dropped).toEqual([{ queryKey: [...KEY, "homes"], type: "inactive" }]);
  });
});
