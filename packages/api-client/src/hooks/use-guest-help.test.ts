import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useCloseGuestHelp,
  useGiveGuestHelp,
  useGuestHelp,
  useGuestHelpCounts,
  useGuestHelpItem,
  useGuestHelpPeople,
  useMatchGuestHelp,
  useSortGuestHelp,
} from "./use-guest-help";

/* The guests who need the team (D-370): where each is asked for and kept. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000d0001";
const HOME = "0192f1a0-0000-7000-8000-0000000d0002";
const CALL = "0192f1a0-0000-7000-8000-0000000d0003";
const AT = `/projects-admin/weddings/${WEDDING}`;
const HELP = `${AT}/guest-help`;
const KEY = ["projects-admin", "weddings", WEDDING];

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
  asked: [] as string[],
  page: { items: [] as unknown[], nextCursor: null },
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
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => {
      seen.asked.push(path);
      return seen.page;
    },
  }),
}));

function useOptionsOf<Options>(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.again = [];
  seen.asked = [];
  seen.page = { items: [], nextCursor: null };
  seen.request.mockClear();
});

describe("what is read", () => {
  it.each([
    ["how many wait", () => useGuestHelpCounts(WEDDING), `${HELP}/counts`, ["counts"]],
    ["one of them", () => useGuestHelpItem(WEDDING, CALL), `${HELP}/${CALL}`, [CALL]],
    ["whom to give it to", () => useGuestHelpPeople(WEDDING), `${HELP}/people`, ["people"]],
    [
      "the reader's own",
      () => useGuestHelp(WEDDING, "yours"),
      `${HELP}?view=yours`,
      ["list", "yours"],
    ],
  ])("asks for %s at its own address, under its own key", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useOptionsOf<Query>(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual([...KEY, "guest-help", ...key]);
  });

  it("asks for nothing its reader may not have, or has not opened", () => {
    const off = { enabled: false };
    expect(useOptionsOf<Query>(() => useGuestHelpCounts(WEDDING, off)).enabled).toBe(false);
    expect(useOptionsOf<Query>(() => useGuestHelpPeople(WEDDING, off)).enabled).toBe(false);
  });
});

describe("what is changed", () => {
  it.each([
    ["gives", () => useGiveGuestHelp(WEDDING, CALL), "u-1", "give", { userId: "u-1" }],
    ["matches", () => useMatchGuestHelp(WEDDING, CALL), HOME, "match", { householdId: HOME }],
    ["sorts", () => useSortGuestHelp(WEDDING, CALL), null, "sort", { note: null }],
    ["closes", () => useCloseGuestHelp(WEDDING, CALL), "No", "close", { note: "No" }],
  ])("%s one, and has them all read again", async (_what, useHook, given, how, body) => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(useHook);
    await mutationFn(given);
    const sent = expect.objectContaining({ method: "POST", body });
    expect(seen.request).toHaveBeenCalledWith(`${HELP}/${CALL}/${how}`, sent);
    onSettled();
    expect(seen.again).toEqual([[...KEY, "guest-help"]]);
  });
});
