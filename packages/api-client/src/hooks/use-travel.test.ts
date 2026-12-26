import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddJourney,
  useArrivalsDay,
  useCancelJourney,
  useChangeJourney,
  useHomesWithoutTravel,
  useHouseholdTravel,
  useMarkArrived,
  useTellLate,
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
  readonly onSuccess: (answer: object) => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
  readonly refetchInterval?: number | false;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  again: [] as unknown[],
  dropped: [] as unknown[],
  asked: [] as string[],
  cache: undefined as unknown,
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
      setQueryData: (_key: unknown, next: (old: unknown) => unknown) => {
        seen.cache = next(seen.cache);
      },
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
    [
      "whom to ring on one day",
      () => useArrivalsDay(WEDDING, "2027-02-12"),
      `${TRAVEL}/arrivals?date=2027-02-12`,
      ["arrivals", "2027-02-12"],
    ],
  ])("asks for %s at its own address, under one key", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useOptionsOf<Query>(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual([...KEY, ...key]);
  });

  it("is asked for again only on a page that watches the day", () => {
    const every = (options?: { refetchInterval: number }) =>
      [
        () => useWeddingTravel(WEDDING, options),
        () => useArrivalsDay(WEDDING, "2027-02-12", options),
      ].map((useHook) => useOptionsOf<Query>(useHook).refetchInterval);
    expect(every()).toEqual([false, false]);
    expect(every({ refetchInterval: 60_000 })).toEqual([60_000, 60_000]);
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
    [
      "marks one as here",
      () => useMarkArrived(WEDDING),
      { journeyId: JOURNEY, isHere: true },
      "POST",
      `/${JOURNEY}/arrived`,
      { isHere: true },
    ],
    [
      "says when one is expected now",
      () => useTellLate(WEDDING),
      { journeyId: JOURNEY, time: "11:20" },
      "POST",
      `/${JOURNEY}/late`,
      { time: "11:20" },
    ],
  ])("%s, and has the travel read again", async (_what, useHook, given, method, path, body) => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(useHook);
    await mutationFn(given);
    const sent = expect.objectContaining({ method, ...(body && { body }) });
    expect(seen.request).toHaveBeenCalledWith(`${TRAVEL}${path}`, sent);
    onSettled();
    // The rooming board says who comes before their room starts; a journey home, on which day they leave.
    const beside = ["rooms", "departures"].map((part) => [...KEY.slice(0, 3), part]);
    expect(seen.again).toEqual([KEY, ...beside]);
    // A form opened next must not begin from who travelled before.
    expect(seen.dropped).toEqual([{ queryKey: [...KEY, "homes"], type: "inactive" }]);
  });

  it("shows what the answer changed at once, without one that was called off", () => {
    const [here, other] = [
      { id: JOURNEY, status: "planned", arrivedAt: null },
      { id: "other", status: "planned", arrivedAt: null },
    ];
    seen.cache = { journeys: [here, other], missing: null };
    const { onSuccess } = useOptionsOf<Mutation>(() => useMarkArrived(WEDDING));
    onSuccess({ journeys: [{ ...here, arrivedAt: "2027-02-12T05:22:00.000Z" }] });
    expect(seen.cache).toEqual({
      journeys: [{ ...here, arrivedAt: "2027-02-12T05:22:00.000Z" }, other],
      missing: null,
    });
    onSuccess({ journeys: [{ ...other, status: "cancelled" }] });
    expect(seen.cache).toMatchObject({ journeys: [{ id: JOURNEY }] });
    // Nothing was read yet: nothing is made up.
    seen.cache = undefined;
    onSuccess({ journeys: [here] });
    expect(seen.cache).toBeUndefined();
  });
});
