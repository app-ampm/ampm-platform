import type { RoomPerson, RoomPersonStanding } from "@ampm/core";

import { Prisma } from "../../generated/prisma/client.js";
import { fullName } from "./guest-name.js";
import { STANDING } from "./guest-reach.js";
import type { Answers } from "./guest-rows.js";

/* Somebody in a room or on a journey: who they are, and whether they still come by what they answered (D-383). */

const NO_ANSWERS = { id: { in: [] } } satisfies Prisma.GuestFunctionAttendanceWhereInput;

/** What guests said of every function that stands, for what is the same whoever asks: a list for the hotel. */
export const EVERY_ANSWER = {
  isInvited: true,
  deletedAt: null,
  weddingFunction: STANDING,
} as const satisfies Prisma.GuestFunctionAttendanceWhereInput;

/**
 * In raw SQL, that the guest `g` is counted: on the list, or erased from it since. Whoever was erased is a number with an
 * answer, an age group and a food, and in no list (AC-27.2, D-394).
 */
export const COUNTED = Prisma.sql`(g.deleted_at IS NULL OR g.erased_at IS NOT NULL)`;

/** In raw SQL, that the guest `g` said that they come to something. */
export const COMES = Prisma.sql`EXISTS (SELECT 1 FROM guest_function_attendance a
  JOIN functions f ON f.id = a.function_id AND f.deleted_at IS NULL AND f.status <> 'cancelled'
  WHERE a.guest_id = g.id AND a.is_invited AND a.status = 'attending' AND a.deleted_at IS NULL)`;

/**
 * In raw SQL, that the guest `g` is off the guest list, or said no to all they are asked to. One who has something left to
 * answer, or was asked to nothing yet, may still come.
 */
export const NO_LONGER_COMES = Prisma.sql`(g.deleted_at IS NOT NULL OR (
  EXISTS (SELECT 1 FROM guest_function_attendance a
    JOIN functions f ON f.id = a.function_id AND f.deleted_at IS NULL AND f.status <> 'cancelled'
    WHERE a.guest_id = g.id AND a.is_invited AND a.deleted_at IS NULL)
  AND NOT EXISTS (SELECT 1 FROM guest_function_attendance a
    JOIN functions f ON f.id = a.function_id AND f.deleted_at IS NULL AND f.status <> 'cancelled'
    WHERE a.guest_id = g.id AND a.is_invited AND a.deleted_at IS NULL AND a.status <> 'not_attending')))`;

/** A guest as this reader sees them: whether they still come is a right of its own (`answersInReach`). */
export const placedGuest = (answers: Answers) =>
  ({
    id: true,
    firstName: true,
    lastName: true,
    ageBand: true,
    deletedAt: true,
    household: { select: { id: true, name: true } },
    attendance: { where: answers ?? NO_ANSWERS, select: { status: true } },
  }) as const satisfies Prisma.GuestSelect;

export type PlacedGuest = Prisma.GuestGetPayload<{ select: ReturnType<typeof placedGuest> }>;

/** Whether they still come, as far as the reader may know it. One who was asked to nothing yet may come. */
function standingOf(guest: PlacedGuest, readsAnswers: boolean): RoomPersonStanding | null {
  if (guest.deletedAt !== null) return "gone";
  if (!readsAnswers) return null;
  const answers = guest.attendance.map(({ status }) => status);
  if (answers.includes("attending")) return "coming";
  const isNo = answers.length > 0 && answers.every((status) => status === "not_attending");
  return isNo ? "not_coming" : "maybe";
}

export const toPlacedPerson = (guest: PlacedGuest, readsAnswers: boolean): RoomPerson => ({
  guestId: guest.id,
  name: fullName(guest),
  ageBand: guest.ageBand,
  household: guest.household,
  standing: standingOf(guest, readsAnswers),
});
