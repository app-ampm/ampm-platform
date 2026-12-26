import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddCar,
  useAddRide,
  useChangeCar,
  useChangeRide,
  useRemoveCar,
  useRemoveRide,
  useTakeDriversSheet,
  useWeddingCars,
} from "./use-cars";

/* The cars of a wedding (D-388, D-389): where each is asked for, and that what a write answers is what is on show. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000e0001";
const CAR = "0192f1a0-0000-7000-8000-0000000e0002";
const RIDE = "0192f1a0-0000-7000-8000-0000000e0003";
const CARS = `/projects-admin/weddings/${WEDDING}/cars`;
const KEY = ["projects-admin", "weddings", WEDDING, "travel", "cars"];

interface Mutation {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess?: (answer: unknown) => Promise<void>;
  readonly onError?: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  asked: [] as string[],
  done: [] as [string, unknown, unknown?][],
  request: vi.fn(async () => ({})),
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
      cancelQueries: async ({ queryKey }: { queryKey: unknown }) =>
        seen.done.push(["stopped", queryKey]),
      setQueryData: (key: unknown, data: unknown) => seen.done.push(["shown", key, data]),
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) =>
        seen.done.push(["read again", queryKey]),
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
  seen.done = [];
  seen.request.mockClear();
});

describe("the wedding's cars", () => {
  it("are read under its travel, and only for whoever may", async () => {
    const { queryKey, queryFn } = useOptionsOf<Query>(() => useWeddingCars(WEDDING));
    await queryFn({});
    expect(seen.asked).toEqual([CARS]);
    expect(queryKey).toEqual(KEY);
    const off = useOptionsOf<Query>(() => useWeddingCars(WEDDING, { enabled: false }));
    expect(off.enabled).toBe(false);
  });

  const car = { name: "Van 1", seats: 6 };
  const ride = { carId: CAR, guestIds: [] };
  it.each([
    ["a new car", useAddCar, car, "", { method: "POST", body: car }],
    ["a car", useChangeCar, { carId: CAR, car }, `/${CAR}`, { method: "PUT", body: car }],
    ["a car gone", useRemoveCar, CAR, `/${CAR}`, { method: "DELETE" }],
    ["a new ride", useAddRide, ride, "/rides", { method: "POST", body: ride }],
    [
      ...(["a ride", useChangeRide, { rideId: RIDE, ride }, `/rides/${RIDE}`] as const),
      { method: "PUT", body: ride },
    ],
    ["a ride gone", useRemoveRide, RIDE, `/rides/${RIDE}`, { method: "DELETE" }],
  ] as const)("sends %s to its own address, and shows the answer", async (...row) => {
    const [, useWrite, given, path, sent] = row;
    const { mutationFn, onSuccess } = useOptionsOf<Mutation>(() => useWrite(WEDDING));
    await mutationFn(given);
    expect(seen.request).toHaveBeenCalledWith(`${CARS}${path}`, expect.objectContaining(sent));
    const answer = { cars: [], rides: [] };
    await onSuccess?.(answer);
    expect(seen.done).toEqual([
      ["stopped", KEY],
      ["shown", KEY, answer],
    ]);
  });

  it("are read again when a write was refused", () => {
    useOptionsOf<Mutation>(() => useAddRide(WEDDING)).onError?.();
    expect(seen.done).toEqual([["read again", KEY]]);
  });

  it("give the drivers' sheet for one day", async () => {
    const { mutationFn } = useOptionsOf<Mutation>(() => useTakeDriversSheet(WEDDING));
    await mutationFn("2027-02-12");
    expect(seen.request).toHaveBeenCalledWith(
      `${CARS}/drivers-sheet`,
      expect.objectContaining({ method: "POST", body: { date: "2027-02-12" } }),
    );
  });
});
