import { afterEach, expect, it, vi } from "vitest";

import { useClientGuests, useClientHousehold, useClientHouseholds } from "./use-client-guests";

/* A wedding's guests as its own family reads them (D-377): where each part is asked for, and under which key. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000e0001";
const HOME = "0192f1a0-0000-7000-8000-0000000e0002";
const AT = `/projects/weddings/${WEDDING}/guests`;

interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: { readonly pageParam?: string }) => Promise<unknown>;
  readonly enabled?: boolean;
  readonly staleTime?: number;
}

const seen = vi.hoisted(() => ({ options: null as unknown, asked: [] as string[] }));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return { keepPreviousData: () => undefined, useQuery: keep, useInfiniteQuery: keep };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    get: async (path: string) => {
      seen.asked.push(path);
    },
  }),
}));

function useOptionsOf(useHook: () => unknown): Query {
  useHook();
  return seen.options as Query;
}

afterEach(() => {
  seen.asked.length = 0;
});

it("asks for the numbers and for one household, afresh each time they are opened", async () => {
  const numbers = useOptionsOf(() => useClientGuests(WEDDING));
  const household = useOptionsOf(() => useClientHousehold(WEDDING, HOME));
  for (const { queryFn } of [numbers, household]) await queryFn({});
  expect(seen.asked).toEqual([AT, `${AT}/households/${HOME}`]);
  expect(numbers).toMatchObject({ enabled: true, staleTime: 0 });
  // A household hangs under the numbers, so whatever has those read again has it read again too.
  expect(household.queryKey.slice(0, numbers.queryKey.length)).toEqual(numbers.queryKey);
});

it("asks for ten households at a time, by what was picked and typed", async () => {
  const cursor = "0192f1a0-0000-7000-8000-0000000e0003";
  const filters = { search: "Rao & sons", reply: "waiting" } as const;
  const { queryFn, queryKey } = useOptionsOf(() => useClientHouseholds(WEDDING, filters));
  await queryFn({});
  await queryFn({ pageParam: cursor });
  await useOptionsOf(() => useClientHouseholds(WEDDING)).queryFn({});
  const narrowed = `${AT}/households?limit=10&search=Rao+%26+sons&reply=waiting`;
  expect(seen.asked).toEqual([
    narrowed,
    `${narrowed}&cursor=${cursor}`,
    `${AT}/households?limit=10`,
  ]);
  expect(queryKey.at(-1)).toEqual(filters);
});

it("asks for nothing without a wedding, or while no household is open", () => {
  expect(useOptionsOf(() => useClientGuests("")).enabled).toBe(false);
  expect(useOptionsOf(() => useClientHouseholds("")).enabled).toBe(false);
  expect(useOptionsOf(() => useClientHousehold(WEDDING, null)).enabled).toBe(false);
});
