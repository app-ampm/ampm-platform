import { afterEach, describe, expect, it, vi } from "vitest";

import { useEraseGuest, useFoundGuests, useTakeGuestData } from "./use-guest-data";

/* What AMPM holds of a guest who asks (AC-27.2, D-394): where each part is asked for, and what is read again. */

const DATA = "/guests-admin/data";
const GUEST = { id: "g1", wedding: { id: "w1", name: "Kapoor & Shah" } };
const HERS = `${DATA}/weddings/w1/guests/g1`;

interface Mutation {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSettled?: () => void;
}
interface Query {
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled: boolean;
  readonly gcTime: number;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  asked: [] as string[],
  again: [] as unknown[],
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
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.again.push(queryKey),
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
  seen.request.mockClear();
});

describe("what AMPM holds of a guest", () => {
  it("is looked for from two letters on, and forgotten with the page", async () => {
    expect(useOptionsOf<Query>(() => useFoundGuests(" a ")).enabled).toBe(false);
    const { queryFn, enabled, gcTime } = useOptionsOf<Query>(() => useFoundGuests(" Asha R "));
    expect([enabled, gcTime]).toEqual([true, 0]);
    await queryFn({});
    expect(seen.asked).toEqual([`${DATA}/guests?search=Asha+R`]);
  });

  it("is taken as a file", async () => {
    await useOptionsOf<Mutation>(useTakeGuestData).mutationFn(GUEST);
    const sent = expect.objectContaining({ method: "POST" });
    expect(seen.request).toHaveBeenCalledWith(`${HERS}/held`, sent);
  });

  it("is erased with who asked, and then every list that may have shown them is read again", async () => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(useEraseGuest);
    await mutationFn({ guest: GUEST, askedBy: "family" });
    const sent = expect.objectContaining({ method: "POST", body: { askedBy: "family" } });
    expect(seen.request).toHaveBeenCalledWith(`${HERS}/erase`, sent);
    onSettled?.();
    expect(seen.again).toEqual([
      ["guests-admin", "data"],
      ["guests-admin", "guests"],
      ["projects-admin", "weddings"],
    ]);
  });
});
