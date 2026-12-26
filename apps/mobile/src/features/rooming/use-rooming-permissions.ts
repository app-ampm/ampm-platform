import type { RoomAllocationStatus, WeddingProjectSummary } from "@ampm/core";
import { useStaffAccess } from "@ampm/api-client";
import { canTransition } from "@ampm/policy";

import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useMayOnWedding, useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

import { useMayCheckIn } from "./use-may-check-in";

const ROOMING = "rooms.room_allocations_occupants";
/** The rooming list is a report, with a right of its own to take it away (§5.16). */
const LISTS = "reports.rooming_list_arrival_or";

export interface RoomingPermissions {
  /** Known to be switched off, so nobody has any; false until `/me` answers. */
  readonly isOff: boolean;
  /** Read who sleeps where. */
  readonly canOpen: boolean;
  /** Read who has no room yet: whoever reads the guests and what they answered. */
  readonly canReadWaiting: boolean;
  readonly canAdd: boolean;
  /** Change a room and put people in it. */
  readonly canChange: boolean;
  readonly canConfirm: boolean;
  readonly canTakeOff: boolean;
  /** Say that a room's guests have its key, or left, once the wedding day is switched on. */
  readonly canCheckIn: boolean;
  /** Read what each hotel was given of the rooms. */
  readonly canReadLists: boolean;
  /** Download a hotel's list, and write down that it has it. */
  readonly canTakeLists: boolean;
}

/**
 * What the person may do with the rooms of one wedding (permission-matrix §5.11 and §7, D-383): the RSVP team and
 * Hospitality put people in them, the Project Manager changes them, Hospitality says yes, takes the list for the hotel
 * and checks their guests in, and the Hotel team reads.
 * Without a wedding, or on a finished one, nothing but reading. The server decides.
 *
 *   const { canAdd, canConfirm } = useRoomingPermissions(wedding);
 */
export function useRoomingPermissions(
  wedding: Pick<WeddingProjectSummary, "id" | "status" | "projectLead"> | undefined,
): RoomingPermissions {
  const guests = useGuestPermissions();
  const access = useStaffAccess();
  const mayOn = useMayOnWedding();
  const principal = useWeddingPrincipal()(wedding ?? null);
  const mayCheckIn = useMayCheckIn(wedding?.id ?? "");
  const canOpen = guests.rooms.canRead;
  const isOpen = wedding !== undefined && wedding.status !== "closed";
  const mayWith = (key: string): boolean => canOpen && isOpen && mayOn(key)(wedding);
  const may = (action: string): boolean => mayWith(`${ROOMING}.${action}`);
  const mayMove = (from: RoomAllocationStatus, to: RoomAllocationStatus): boolean =>
    may("update") &&
    principal !== null &&
    canTransition(principal, "room_allocation", from, to, { projectId: wedding?.id }) !== null;
  return {
    isOff: guests.isOff,
    canOpen,
    canReadWaiting: canOpen && guests.canOpen && guests.replies.canRead,
    canAdd: may("create"),
    canChange: may("update"),
    canConfirm: mayMove("proposed", "confirmed"),
    canTakeOff: mayMove("proposed", "cancelled"),
    canCheckIn: canOpen && isOpen && mayCheckIn,
    canReadLists: canOpen && access.holds(`${LISTS}.read`),
    canTakeLists: mayWith(`${LISTS}.export`),
  };
}
