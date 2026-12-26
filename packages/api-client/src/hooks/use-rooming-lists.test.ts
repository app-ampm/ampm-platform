import { afterEach, expect, it, vi } from "vitest";

import { useClientHouseholdRooms, useClientRooms } from "./use-client-rooms";
import { useClientHouseholdTravel, useClientTravel } from "./use-client-travel";
import { useGiveRoomingList, useRoomingLists, useTakeRoomingList } from "./use-rooming-lists";

/* The hotel's list and the family's rooms (D-385): where each is asked for, and what a write has read again. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000e0001";
const HOME = "0192f1a0-0000-7000-8000-0000000e0002";
const HOTEL = "0192f1a0-0000-7000-8000-0000000e0003";
const LIST = "0192f1a0-0000-7000-8000-0000000e0004";
const LISTS = `/projects-admin/weddings/${WEDDING}/rooming-lists`;
const LISTS_KEY = ["projects-admin", "weddings", WEDDING, "rooms", "lists"];

interface Mutation {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess?: (answer: unknown) => void;
  readonly onSettled: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  asked: [] as string[],
  again: [] as unknown[],
  cached: [] as unknown[][],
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
      setQueryData: (key: unknown, data: unknown) => seen.cached.push([key, data]),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => {
      seen.asked.push(path);
    },
  }),
}));

function useOptionsOf<Options>(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.asked = [];
  seen.again = [];
  seen.cached = [];
  seen.request.mockClear();
});

it("reads the lists under the rooming board, and only for whoever may", async () => {
  const { queryKey, queryFn } = useOptionsOf<Query>(() => useRoomingLists(WEDDING));
  await queryFn({});
  expect(seen.asked).toEqual([LISTS]);
  expect(queryKey).toEqual(LISTS_KEY);
  const off = useOptionsOf<Query>(() => useRoomingLists(WEDDING, { enabled: false }));
  expect(off.enabled).toBe(false);
});

it("takes one hotel's list, and has the lists read again", async () => {
  const { mutationFn, onSettled } = useOptionsOf<Mutation>(() => useTakeRoomingList(WEDDING));
  await mutationFn(HOTEL);
  expect(seen.request).toHaveBeenCalledWith(
    LISTS,
    expect.objectContaining({ method: "POST", body: { hotelId: HOTEL } }),
  );
  onSettled();
  expect(seen.again).toEqual([LISTS_KEY]);
});

it("writes down who has a list, and shows the answer at once", async () => {
  const write = useOptionsOf<Mutation>(() => useGiveRoomingList(WEDDING));
  await write.mutationFn({ listId: LIST, givenTo: "Reservations" });
  expect(seen.request).toHaveBeenCalledWith(
    `${LISTS}/${LIST}/given`,
    expect.objectContaining({ method: "POST", body: { givenTo: "Reservations" } }),
  );
  write.onSuccess?.({ hotels: [] });
  write.onSettled();
  expect(seen.cached).toEqual([[LISTS_KEY, { hotels: [] }]]);
  expect(seen.again).toEqual([LISTS_KEY]);
});

it.each([
  ["rooms", useClientRooms, useClientHouseholdRooms],
  ["travel", useClientTravel, useClientHouseholdTravel],
] as const)(
  "reads the family's %s beside its guests, a household's once it is open",
  async (name, useNumbers, useHousehold) => {
    const numbers = useOptionsOf<Query>(() => useNumbers(WEDDING));
    const household = useOptionsOf<Query>(() => useHousehold(WEDDING, HOME));
    for (const { queryFn } of [numbers, household]) await queryFn({});
    const path = `/projects/weddings/${WEDDING}/${name}`;
    expect(seen.asked).toEqual([path, `${path}/households/${HOME}`]);
    expect(household.queryKey.slice(0, numbers.queryKey.length)).toEqual(numbers.queryKey);
    expect(useOptionsOf<Query>(() => useNumbers("")).enabled).toBe(false);
    expect(useOptionsOf<Query>(() => useHousehold(WEDDING, null)).enabled).toBe(false);
  },
);
