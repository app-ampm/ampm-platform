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
import { useHouseholdLink, useMakeHouseholdLink } from "./use-guest-links";

/* The guests who need the team, and the link a household answers from (D-370): where each is asked for and kept. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000d0001";
const HOME = "0192f1a0-0000-7000-8000-0000000d0002";
const CALL = "0192f1a0-0000-7000-8000-0000000d0003";
const LINK = { id: "0192f1a0-0000-7000-8000-0000000d0004" };
const AT = `/projects-admin/weddings/${WEDDING}`;
const HELP = `${AT}/guest-help`;
const LINKS = `${AT}/guest-links`;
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

  it("knows the link a household has now, whatever was stopped before it", async () => {
    const { queryFn } = useOptionsOf<Query>(() => useHouseholdLink(WEDDING, HOME));
    expect(await queryFn({})).toBeNull();
    expect(seen.asked).toEqual([`${LINKS}?householdId=${HOME}`]);
    const expired = { ...LINK, state: "expired" };
    seen.page = { items: [{ id: "old", state: "stopped" }, expired], nextCursor: null };
    expect(await queryFn({})).toEqual(expired);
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

  it("makes a household its first link, or one in place of the link it has", async () => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(() =>
      useMakeHouseholdLink(WEDDING, HOME),
    );
    await mutationFn(null);
    await mutationFn(LINK);
    const first = expect.objectContaining({ body: { scope: "household", householdId: HOME } });
    expect(seen.request).toHaveBeenNthCalledWith(1, LINKS, first);
    const next = expect.objectContaining({ method: "POST" });
    expect(seen.request).toHaveBeenNthCalledWith(2, `${LINKS}/${LINK.id}/replace`, next);
    onSettled();
    expect(seen.again).toEqual([[...KEY, "guest-links"]]);
  });
});
