import { afterEach, describe, expect, it, vi } from "vitest";

import { guestSendingKey } from "./guest-message-keys";
import {
  useGuestSettings,
  useHouseholdNeeds,
  useHouseholdNotes,
  useWriteGuestNeeds,
  useWriteGuestNotes,
  useWriteGuestSettings,
} from "./use-guest-private";
import {
  useGuestHeadcount,
  useHeadcountNeeds,
  useHouseholdReplies,
  useWriteReply,
} from "./use-guest-replies";
import { guestsPath, useGuestCounts, useGuests, useInviteGuests } from "./use-guests";
import {
  useAddGuest,
  useCreateHousehold,
  useHousehold,
  useHouseholdOptions,
  useRemoveGuest,
  useRemoveHousehold,
  useUpdateGuest,
  useUpdateHousehold,
} from "./use-households";

/* The guests of a wedding: what is asked for and where it is kept, and what is read again. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000d0001";
const HOME = "0192f1a0-0000-7000-8000-0000000d0002";
const GUEST = "0192f1a0-0000-7000-8000-0000000d0003";
const LIST = "/guests-admin/guests";
const LIST_KEY = ["guests-admin", "guests"];
const AT = `/projects-admin/weddings/${WEDDING}`;
const HOMES = `${AT}/households`;
const HOMES_KEY = ["projects-admin", "weddings", WEDDING, "households"];
const ROOMS_KEY = ["projects-admin", "weddings", WEDDING, "rooms"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSettled?: () => void;
  readonly onSuccess?: (answer: unknown, given?: unknown) => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  again: [] as unknown[],
  removed: [] as unknown[],
  request: vi.fn(async () => ({})),
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => ({
  keepPreviousData: () => undefined,
  useQuery: (options: unknown) => {
    seen.query = options;
    return {};
  },
  useInfiniteQuery: (options: unknown) => {
    seen.query = options;
    return {};
  },
  useMutation: (options: unknown) => {
    seen.mutation = options;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.again.push(queryKey),
    removeQueries: ({ queryKey }: { queryKey: unknown }) => seen.removed.push(queryKey),
  }),
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => seen.asked.push(path),
  }),
}));

function useMutationOf(useHook: () => unknown): Mutation {
  useHook();
  return seen.mutation as Mutation;
}
function useQueryOf(useHook: () => unknown): Query {
  useHook();
  return seen.query as Query;
}

afterEach(() => {
  seen.again = [];
  seen.removed = [];
  seen.asked = [];
  seen.request.mockClear();
});

describe("what is read", () => {
  it.each([
    [
      "the counts",
      () => useGuestCounts({ projectId: WEDDING, tier: "VIP" }),
      `${LIST}/counts?projectId=${WEDDING}&tier=VIP`,
      [...LIST_KEY, "counts", { projectId: WEDDING, tier: "VIP" }],
    ],
    ["every count", () => useGuestCounts(), `${LIST}/counts`, [...LIST_KEY, "counts", {}]],
    ["one household", () => useHousehold(WEDDING, HOME), `${HOMES}/${HOME}`, [...HOMES_KEY, HOME]],
    [
      "what its form offers",
      () => useHouseholdOptions(WEDDING),
      `${HOMES}/options`,
      [...HOMES_KEY, "options"],
    ],
    [
      "what its people need",
      () => useHouseholdNeeds(WEDDING, HOME),
      `${HOMES}/${HOME}/needs`,
      [...HOMES_KEY, HOME, "needs"],
    ],
    [
      "the team's notes",
      () => useHouseholdNotes(WEDDING, HOME),
      `${HOMES}/${HOME}/notes`,
      [...HOMES_KEY, HOME, "notes"],
    ],
    [
      "how the wedding asks",
      () => useGuestSettings(WEDDING),
      `${AT}/guest-settings`,
      [...HOMES_KEY, "settings"],
    ],
    [
      "how many come",
      () => useGuestHeadcount(WEDDING),
      `${AT}/guests/headcount`,
      [...HOMES_KEY, "headcount"],
    ],
    [
      "what they need",
      () => useHeadcountNeeds(WEDDING),
      `${AT}/guests/headcount/needs`,
      [...HOMES_KEY, "headcount", "needs"],
    ],
    [
      "what a household answered",
      () => useHouseholdReplies(WEDDING, HOME),
      `${HOMES}/${HOME}/replies`,
      [...HOMES_KEY, HOME, "replies"],
    ],
  ])("asks for %s at its own address, under its own key", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("asks for the list with only the filters given", async () => {
    const query = { projectId: WEDDING, side: "bride", sort: "household" } as const;
    expect(guestsPath({})).toBe(`${LIST}?limit=100`);
    const { queryKey, queryFn } = useQueryOf(() => useGuests(query));
    await queryFn({});
    expect(seen.asked).toEqual([
      `${LIST}?projectId=${WEDDING}&side=bride&sort=household&limit=100`,
    ]);
    expect(queryKey).toEqual([...LIST_KEY, "list", query]);
  });

  it("asks for no part its reader may not have", () => {
    const off = { enabled: false };
    expect(useQueryOf(() => useGuestCounts({}, off)).enabled).toBe(false);
    expect(useQueryOf(() => useHouseholdOptions(WEDDING, off)).enabled).toBe(false);
    expect(useQueryOf(() => useHouseholdNeeds(WEDDING, HOME, off)).enabled).toBe(false);
    expect(useQueryOf(() => useHouseholdNotes(WEDDING, HOME, off)).enabled).toBe(false);
    expect(useQueryOf(() => useGuestSettings(WEDDING, off)).enabled).toBe(false);
    expect(useQueryOf(() => useGuestHeadcount(WEDDING, off)).enabled).toBe(false);
    expect(useQueryOf(() => useHeadcountNeeds(WEDDING, off)).enabled).toBe(false);
    expect(useQueryOf(() => useHouseholdReplies(WEDDING, HOME, off)).enabled).toBe(false);
  });
});

describe("what is changed", () => {
  const body = { name: "The Mehtas" };
  const ofGuest = { guestId: GUEST, body };

  it.each([
    ["adds a household", () => useCreateHousehold(WEDDING), body, "POST", HOMES],
    ["changes one", () => useUpdateHousehold(WEDDING, HOME), body, "PATCH", `${HOMES}/${HOME}`],
    ["adds a guest", () => useAddGuest(WEDDING, HOME), body, "POST", `${HOMES}/${HOME}/guests`],
    ["changes one", () => useUpdateGuest(WEDDING), ofGuest, "PATCH", `${AT}/guests/${GUEST}`],
    ["asks many", () => useInviteGuests(WEDDING), body, "POST", `${AT}/guests/functions`],
    ["needs", () => useWriteGuestNeeds(WEDDING), ofGuest, "PUT", `${AT}/guests/${GUEST}/needs`],
    [
      "a note on a guest",
      () => useWriteGuestNotes(WEDDING, HOME),
      ofGuest,
      "PUT",
      `${AT}/guests/${GUEST}/notes`,
    ],
    [
      "a note on the household",
      () => useWriteGuestNotes(WEDDING, HOME),
      { guestId: null, body },
      "PUT",
      `${HOMES}/${HOME}/notes`,
    ],
    ["a reply", () => useWriteReply(WEDDING, HOME), body, "POST", `${HOMES}/${HOME}/replies`],
  ])(
    "%s, and reads the guests again whatever came of it",
    async (_what, useHook, given, method, at) => {
      const { mutationFn, onSettled } = useMutationOf(useHook);
      await mutationFn(given);
      expect(seen.request).toHaveBeenCalledWith(at, expect.objectContaining({ method, body }));
      onSettled?.();
      expect(seen.again).toEqual([HOMES_KEY, LIST_KEY, ROOMS_KEY]);
    },
  );

  it("settings, and reads the guests and what is sent to them again, as no link goes out without a phone", async () => {
    const { mutationFn, onSettled } = useMutationOf(() => useWriteGuestSettings(WEDDING));
    await mutationFn(body);
    const sent = expect.objectContaining({ method: "PUT", body });
    expect(seen.request).toHaveBeenCalledWith(`${AT}/guest-settings`, sent);
    onSettled?.();
    expect(seen.again).toEqual([HOMES_KEY, LIST_KEY, ROOMS_KEY, guestSendingKey(WEDDING)]);
  });

  it("takes one person off", async () => {
    const { mutationFn, onSettled } = useMutationOf(() => useRemoveGuest(WEDDING));
    await mutationFn(GUEST);
    const sent = expect.objectContaining({ method: "DELETE" });
    expect(seen.request).toHaveBeenCalledWith(`${AT}/guests/${GUEST}`, sent);
    onSettled?.();
    expect(seen.again).toEqual([HOMES_KEY, LIST_KEY, ROOMS_KEY]);
  });

  it("forgets a household that was taken off before it reads the rest again", async () => {
    const { mutationFn, onSuccess } = useMutationOf(() => useRemoveHousehold(WEDDING));
    await mutationFn(HOME);
    const sent = expect.objectContaining({ method: "DELETE" });
    expect(seen.request).toHaveBeenCalledWith(`${HOMES}/${HOME}`, sent);
    onSuccess?.({}, HOME);
    expect(seen.removed).toEqual([[...HOMES_KEY, HOME]]);
    expect(seen.again).toEqual([HOMES_KEY, LIST_KEY, ROOMS_KEY]);
  });
});
