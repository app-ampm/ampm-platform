import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddWeddingHotel,
  useAddWeddingVenue,
  useRemoveWeddingHotel,
  useRemoveWeddingVenue,
  useUpdateWeddingHotel,
  useUpdateWeddingVenue,
} from "./use-wedding-places";

/* Where a wedding happens (D-311): what is sent, what is kept, and what is read again after. */

const PROJECT_ID = "0192f1a0-0000-7000-8000-0000000a0001";
const PLACE = "0192f1a0-0000-7000-8000-0000000c0001";
const HOTEL = "0192f1a0-0000-7000-8000-0000000d0001";
const PATH = `/projects-admin/weddings/${PROJECT_ID}`;
const KEY = ["projects-admin", "weddings", PROJECT_ID];

interface Options {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  cached: [] as unknown[],
  request: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({}),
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

function useOptionsOf(useHook: (projectId: string) => unknown): Options {
  useHook(PROJECT_ID);
  return seen.options as Options;
}

afterEach(() => {
  seen.invalidated = [];
  seen.cached = [];
  seen.request.mockClear();
});

describe("where a wedding happens", () => {
  it("sends each change to its own address", async () => {
    const hotel = { hotelId: HOTEL, role: "primary" };
    await useOptionsOf(useAddWeddingHotel).mutationFn(hotel);
    await useOptionsOf(useUpdateWeddingHotel).mutationFn({
      placeId: PLACE,
      body: { role: "overflow" },
    });
    await useOptionsOf(useRemoveWeddingHotel).mutationFn(PLACE);
    await useOptionsOf(useAddWeddingVenue).mutationFn({ name: "Lawn" });
    await useOptionsOf(useUpdateWeddingVenue).mutationFn({ placeId: PLACE, body: { notes: null } });
    await useOptionsOf(useRemoveWeddingVenue).mutationFn(PLACE);
    expect(seen.request.mock.calls).toMatchObject([
      [`${PATH}/hotels`, { method: "POST", body: hotel }],
      [`${PATH}/hotels/${PLACE}`, { method: "PATCH", body: { role: "overflow" } }],
      [`${PATH}/hotels/${PLACE}`, { method: "DELETE" }],
      [`${PATH}/venues`, { method: "POST", body: { name: "Lawn" } }],
      [`${PATH}/venues/${PLACE}`, { method: "PATCH", body: { notes: null } }],
      [`${PATH}/venues/${PLACE}`, { method: "DELETE" }],
    ]);
  });

  it("keeps the places it was answered with, and reads all that names one again", () => {
    const places = { hotels: [], venues: [] };
    useOptionsOf(useAddWeddingHotel).onSuccess(places);
    expect(seen.cached).toEqual([[[...KEY, "places"], places]]);
    expect(seen.invalidated).toEqual([
      { queryKey: KEY, exact: true },
      { queryKey: ["projects-admin", "weddings", "list"] },
      { queryKey: [...KEY, "functions"] },
      { queryKey: [...KEY, "room-blocks"] },
      { queryKey: [...KEY, "rooms"] },
      { queryKey: ["tasks"] },
    ]);
  });

  it("reads the places again after a refusal", () => {
    useOptionsOf(useRemoveWeddingVenue).onError();
    expect(seen.cached).toEqual([]);
    expect(seen.invalidated).toEqual([{ queryKey: [...KEY, "places"] }]);
  });
});
