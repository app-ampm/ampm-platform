import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  homesWithoutRoomPage,
  householdRooms,
  roomsChanged,
  weddingRooming,
  type HomesWithoutRoomInput,
  type HomesWithoutRoomPage,
  type HomeWithoutRoom,
  type HouseholdRooms,
  type HouseholdStay,
  type RoomDeskInput,
  type RoomPeopleInput,
  type RoomsAddInput,
  type RoomsChanged,
  type RoomStatusRequest,
  type RoomUpdateRequest,
  type WeddingRooming,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorPages, type CursorListOptions } from "./use-cursor-list";
import { arrivalsKey, departuresKey, roomingKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * Who sleeps where at a wedding (TW-55, D-383). A write answers with the rooms it touched, which stand on the board at
 * once; the board is then read again for their order, and with it who has no room yet.
 */

const roomsPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/rooms`;
const boardKey = (projectId: string) => [...roomingKey(projectId), "board"] as const;
const homePath = (projectId: string, householdId: string): string =>
  `${roomsPath(projectId)}/homes/${householdId}`;
const homeKey = (projectId: string, householdId: string) =>
  [...roomingKey(projectId), "homes", householdId] as const;

interface ReadOptions {
  readonly enabled?: boolean | undefined;
}

/** The rooms on the board with who is in each, beside the wedding's hotels and how many rooms they hold. */
export function useRooming(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<WeddingRooming>({
    queryKey: boardKey(projectId),
    queryFn: ({ signal }) => api.get(roomsPath(projectId), weddingRooming, signal),
    enabled,
  });
}

/**
 * The homes that come and have no room yet, or those that sleep elsewhere, by name. `first.counts` says how many people
 * and homes there are, whatever is searched for.
 *
 *   const { items, first } = useHomesWithoutRoom(projectId, { search: "rao" });
 */
export function useHomesWithoutRoom(
  projectId: string,
  { search, show }: Pick<HomesWithoutRoomInput, "search" | "show"> = {},
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  const wanted = { ...(search ? { search } : {}), ...(show ? { show } : {}) };
  return useCursorPages<HomeWithoutRoom, HomesWithoutRoomPage>(
    [...roomingKey(projectId), "waiting", wanted],
    (cursor, signal) => {
      const asked = new URLSearchParams({ ...wanted, ...(cursor ? { cursor } : {}) }).toString();
      const path = `${roomsPath(projectId)}/waiting${asked ? `?${asked}` : ""}`;
      return api.get(path, homesWithoutRoomPage, signal);
    },
    options,
  );
}

/** The board with these rooms as they now stand: one that was taken off is gone, a new one stands last for a moment. */
export function withRooms(board: WeddingRooming, { rooms }: RoomsChanged): WeddingRooming {
  const changed = new Map(rooms.map((room) => [room.id, room]));
  const known = new Set(board.rooms.map(({ id }) => id));
  const all = [
    ...board.rooms.map((room) => changed.get(room.id) ?? room),
    ...rooms.filter(({ id }) => !known.has(id)),
  ];
  return { ...board, rooms: all.filter(({ status }) => status !== "cancelled") };
}

interface RoomsWrite {
  readonly method: "POST" | "PATCH" | "PUT";
  /** After the board's own address: nothing, or which room. */
  readonly path: string;
  readonly body: object;
}

function useRoomsWrite<Given>(
  projectId: string,
  write: (given: Given) => RoomsWrite,
  alsoRead: readonly (readonly unknown[])[] = [],
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<RoomsChanged, Error, Given>({
    mutationFn: (given) => {
      const { path, ...sent } = write(given);
      return api.request(`${roomsPath(projectId)}${path}`, { ...sent, schema: roomsChanged });
    },
    onSuccess: (changed) =>
      void queryClient.setQueryData<WeddingRooming>(
        boardKey(projectId),
        (board) => board && withRooms(board, changed),
      ),
    onSettled: () => {
      for (const queryKey of [roomingKey(projectId), ...alsoRead]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}

/** Put rooms of one kind on the board, one for each number. */
export const useAddRooms = (projectId: string) =>
  useRoomsWrite<RoomsAddInput>(projectId, (body) => ({ method: "POST", path: "", body }));

export interface RoomChange {
  readonly roomId: string;
  readonly change: RoomUpdateRequest;
}

export const useChangeRoom = (projectId: string) =>
  useRoomsWrite<RoomChange>(projectId, ({ roomId, change }) => ({
    method: "PATCH",
    path: `/${roomId}`,
    body: change,
  }));

/** Everybody who then sleeps in the room; `isMove` takes them out of the one they have. */
export interface RoomPeopleChange extends RoomPeopleInput {
  readonly roomId: string;
}

export const useSetRoomPeople = (projectId: string) =>
  useRoomsWrite<RoomPeopleChange>(projectId, ({ roomId, ...body }) => ({
    method: "PUT",
    path: `/${roomId}/people`,
    body,
  }));

/** Confirm rooms, or take them off the board: all of them, or none. */
export const useSetRoomStatus = (projectId: string) =>
  useRoomsWrite<RoomStatusRequest>(projectId, (body) => ({
    method: "POST",
    path: "/status",
    body,
  }));

/** What the hotel's desk did with a room: gave out its key, took it back, or neither after all. */
export interface RoomDeskChange extends RoomDeskInput {
  readonly roomId: string;
}

/**
 * Check a room in or out, or take either back (TW-56, D-423). Refused when the room has moved since it was seen. The
 * arrivals are read again too, for they say which room it is and the desk gives its number, and so is who has left.
 *
 *   desk.mutateAsync({ roomId, seen: "confirmed", status: "checked_in", number: "214" });
 */
export const useMoveRoomAtDesk = (projectId: string) =>
  useRoomsWrite<RoomDeskChange>(
    projectId,
    ({ roomId, ...body }) => ({ method: "PUT", path: `/${roomId}/desk`, body }),
    [arrivalsKey(projectId), departuresKey(projectId)],
  );

/** The rooms one household sleeps in, and what it said of where it stays. */
export function useHouseholdRooms(
  projectId: string,
  householdId: string,
  { enabled = true }: ReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<HouseholdRooms>({
    queryKey: homeKey(projectId, householdId),
    queryFn: ({ signal }) => api.get(homePath(projectId, householdId), householdRooms, signal),
    enabled,
  });
}

/** What a household said of where it stays, whole. */
export interface HouseholdStayChange {
  readonly householdId: string;
  readonly stay: HouseholdStay;
}

export function useSetHouseholdStay(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HouseholdRooms, Error, HouseholdStayChange>({
    mutationFn: ({ householdId, stay }) =>
      api.request(homePath(projectId, householdId), {
        method: "PUT",
        body: stay,
        schema: householdRooms,
      }),
    onSuccess: (rooms, { householdId }) =>
      void queryClient.setQueryData(homeKey(projectId, householdId), rooms),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomingKey(projectId) }),
  });
}
