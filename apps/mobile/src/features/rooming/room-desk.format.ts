import {
  formatDay,
  indiaClock,
  indiaDay,
  isDeskOpen,
  type RoomDeskStatus,
  type RoomOnBoard,
} from "@ampm/core";

import { roomName } from "./rooming.format";

/* A room at the hotel's desk (TW-55, TW-56, D-423): what is next for it, and since when its guests are there. No fetching. */

/** Where a room stood, and where a press takes it. */
export interface DeskMove {
  readonly seen: RoomDeskStatus;
  readonly status: RoomDeskStatus;
}

export const GIVES_KEY: DeskMove = { seen: "confirmed", status: "checked_in" };
export const TAKES_KEY: DeskMove = { seen: "checked_in", status: "checked_out" };

/** What the desk does next with a room today: gives its guests the key, or has it back; null for nothing. */
export function nextAtDesk(room: RoomOnBoard, today: string): "check-in" | "check-out" | null {
  if (room.status === "checked_in") return "check-out";
  const isTheirs = room.status === "confirmed" && room.people.length > 0;
  return isTheirs && isDeskOpen(room, today) ? "check-in" : null;
}

/** The way back of what was pressed last, in the words of its button; null while nothing was. */
export function wayBack({ status }: Pick<RoomOnBoard, "status">): {
  readonly label: string;
  readonly move: DeskMove;
} | null {
  if (status === "checked_in") {
    return { label: "Not checked in yet", move: { seen: "checked_in", status: "confirmed" } };
  }
  if (status !== "checked_out") return null;
  return { label: "Not checked out yet", move: { seen: "checked_out", status: "checked_in" } };
}

/** "14:05", with its day once that is another one. */
function clockOf(iso: string, now: Date): string {
  const day = indiaDay(new Date(iso));
  return day === indiaDay(now) ? indiaClock(iso) : `${indiaClock(iso)} on ${formatDay(day)}`;
}

/**
 * Since when they have the room, or when they left it; null before.
 *
 * @example
 * deskWords(room, new Date()); // "Here since 14:05"
 */
export function deskWords(
  { checkedInAt, checkedOutAt }: Pick<RoomOnBoard, "checkedInAt" | "checkedOutAt">,
  now: Date,
): string | null {
  if (checkedOutAt) return `Left at ${clockOf(checkedOutAt, now)}`;
  return checkedInAt ? `Here since ${clockOf(checkedInAt, now)}` : null;
}

/** What is said once it is done; `room` is the room as it then stands. */
export function deskDone(room: RoomOnBoard, { seen, status }: DeskMove): string {
  const name = roomName(room);
  if (status === "confirmed") return `${name}: not checked in yet`;
  if (status === "checked_out") return `${name}: checked out`;
  return `${name}: ${seen === "checked_out" ? "not checked out yet" : "checked in"}`;
}
