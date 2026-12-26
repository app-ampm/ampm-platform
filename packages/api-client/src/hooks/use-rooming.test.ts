import type { RoomOnBoard, WeddingRooming } from "@ampm/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddRooms,
  useChangeRoom,
  useHomesWithoutRoom,
  useHouseholdRooms,
  useMoveRoomAtDesk,
  useRooming,
  useSetHouseholdStay,
  useSetRoomPeople,
  useSetRoomStatus,
  withRooms,
} from "./use-rooming";

/* Who sleeps where (D-383): where each is asked for and kept, and what a change does to the board on screen. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000e0001";
const HOME = "0192f1a0-0000-7000-8000-0000000e0002";
const ROOM = "0192f1a0-0000-7000-8000-0000000e0003";
const ROOMS = `/projects-admin/weddings/${WEDDING}/rooms`;
const KEY = ["projects-admin", "weddings", WEDDING, "rooms"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown, given?: unknown) => void;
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
      return { items: [], nextCursor: null };
    },
  }),
}));

function useOptionsOf<Options>(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

const room = (id: string, extra: Partial<RoomOnBoard> = {}): RoomOnBoard =>
  ({ id, status: "proposed", people: [], number: null, ...extra }) as unknown as RoomOnBoard;
const board = (rooms: RoomOnBoard[]): WeddingRooming => ({
  hotels: [],
  held: [],
  rooms,
  daysWithoutRoom: [],
});

afterEach(() => {
  seen.again = [];
  seen.asked = [];
  seen.cached = [];
  seen.request.mockClear();
});

describe("what is read", () => {
  it.each([
    ["the board", () => useRooming(WEDDING), ROOMS, ["board"]],
    [
      "who has no room",
      () => useHomesWithoutRoom(WEDDING, { search: "rao" }),
      `${ROOMS}/waiting?search=rao`,
      ["waiting", { search: "rao" }],
    ],
    ["all of them", () => useHomesWithoutRoom(WEDDING), `${ROOMS}/waiting`, ["waiting", {}]],
    [
      "one household's rooms",
      () => useHouseholdRooms(WEDDING, HOME),
      `${ROOMS}/homes/${HOME}`,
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
    expect(useOptionsOf<Query>(() => useRooming(WEDDING, off)).enabled).toBe(false);
    expect(useOptionsOf<Query>(() => useHouseholdRooms(WEDDING, HOME, off)).enabled).toBe(false);
  });
});

describe("what is changed", () => {
  const move = { guestIds: [HOME], isMove: true };
  const off = { roomIds: [ROOM], status: "cancelled" } as const;
  it.each([
    ["adds rooms", () => useAddRooms(WEDDING), { numbers: ["1"] }, "POST", "", { numbers: ["1"] }],
    [
      "changes one",
      () => useChangeRoom(WEDDING),
      { roomId: ROOM, change: { floor: "1" } },
      "PATCH",
      `/${ROOM}`,
      { floor: "1" },
    ],
    [
      "puts people in one",
      () => useSetRoomPeople(WEDDING),
      { roomId: ROOM, ...move },
      "PUT",
      `/${ROOM}/people`,
      move,
    ],
    ["takes some off", () => useSetRoomStatus(WEDDING), off, "POST", "/status", off],
  ])("%s, and has the board read again", async (_what, useHook, given, method, path, body) => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(useHook);
    await mutationFn(given);
    const sent = expect.objectContaining({ method, body });
    expect(seen.request).toHaveBeenCalledWith(`${ROOMS}${path}`, sent);
    onSettled();
    expect(seen.again).toEqual([KEY]);
  });

  it("moves one at the hotel's desk, and has who comes and goes read again with the board (D-423)", async () => {
    const { mutationFn, onSettled } = useOptionsOf<Mutation>(() => useMoveRoomAtDesk(WEDDING));
    const body = { status: "checked_in", seen: "confirmed", number: "214" };
    await mutationFn({ roomId: ROOM, ...body });
    const sent = expect.objectContaining({ method: "PUT", body });
    expect(seen.request).toHaveBeenCalledWith(`${ROOMS}/${ROOM}/desk`, sent);
    onSettled();
    expect(seen.again).toEqual([
      KEY,
      ["projects-admin", "weddings", WEDDING, "travel", "arrivals"],
      ["projects-admin", "weddings", WEDDING, "departures"],
    ]);
  });

  it("keeps what a household said of where it stays", async () => {
    const stay = { needsRoom: "no", wishes: null } as const;
    const { mutationFn, onSuccess } = useOptionsOf<Mutation>(() => useSetHouseholdStay(WEDDING));
    await mutationFn({ householdId: HOME, stay });
    const sent = expect.objectContaining({ method: "PUT", body: stay });
    expect(seen.request).toHaveBeenCalledWith(`${ROOMS}/homes/${HOME}`, sent);
    onSuccess("theirs", { householdId: HOME, stay });
    expect(seen.cached).toEqual([[[...KEY, "homes", HOME], "theirs"]]);
  });
});

describe("withRooms", () => {
  it("shows a changed room in its place, a new one last, and no longer one that was taken off", () => {
    const before = board([room("a"), room("b"), room("c")]);
    const rooms = [room("b", { number: "12" }), room("c", { status: "cancelled" }), room("d")];
    const after = withRooms(before, { rooms }).rooms;
    expect(after.map(({ id, number }) => [id, number])).toEqual([
      ["a", null],
      ["b", "12"],
      ["d", null],
    ]);
  });
});
