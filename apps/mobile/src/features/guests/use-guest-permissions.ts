import { isFeatureOn, useMe, useStaffAccess } from "@ampm/api-client";
import { GUESTS_FEATURE, WEDDINGS_FEATURE } from "@ampm/core";

const GUESTS = "guests.family_groups_guests_standard";
const NEEDS = "guests.guest_sensitive_fields";
const NOTES = "guests.guest_internal_notes";
const ATTENDANCE = "guests.attendance";
const REPLIES = "guests.rsvp_responses";
const HELP = "guests.guest_support_requests";
const LINKS = "guests.rsvp_tokens";
const MESSAGES = "guests.invitation_distribution";
const ROOMS = "rooms.room_allocations_occupants";
const TRAVEL = "rooms.travel_segments";

/** Whether the person reads one part of a guest, and whether they write it. */
export interface GuestPartPermission {
  readonly canRead: boolean;
  readonly canWrite: boolean;
}

export interface GuestPermissions {
  /** Known to be switched off, so nobody has any; false until `/me` answers. */
  readonly isOff: boolean;
  readonly canOpen: boolean;
  readonly canCreate: boolean;
  readonly canEdit: boolean;
  readonly canRemove: boolean;
  /** Until when a wedding asks, and whom its guests ring: whoever puts guests on the list. */
  readonly canSetAsking: boolean;
  /** Begin to ask for an identity document; whoever sets the rest may only stop it (D-392). */
  readonly canAskIdentity: boolean;
  /** What a guest is allergic to, and what helps them get about. */
  readonly needs: GuestPartPermission;
  /** What only the team reads. */
  readonly notes: GuestPartPermission;
  /** What a guest is asked to, and what they answered. */
  readonly replies: GuestPartPermission;
  /** Each time a household answered, and who of the team wrote it down. */
  readonly canReadReplyLog: boolean;
  /** Whom to call, and what came of it (D-375): for whoever reads the replies as they were told. */
  readonly calls: GuestPartPermission;
  /** The guests who need the team (D-370). */
  readonly help: GuestPartPermission;
  /** Where a household sleeps, and what it asked for (D-383). */
  readonly rooms: GuestPartPermission;
  /** How a household comes and goes home (D-386). */
  readonly travel: GuestPartPermission;
  /** The links guests answer from. */
  readonly links: {
    readonly canRead: boolean;
    readonly canMake: boolean;
    /** Stop one, or give it another last day. */
    readonly canChange: boolean;
  };
  /** What the guests are sent (D-372). */
  readonly messages: {
    readonly canRead: boolean;
    /** Send an invitation to the guests, and again to those it did not reach. */
    readonly canSend: boolean;
    /** Call one off, and send the messages that go by hand. */
    readonly canChange: boolean;
  };
}

/**
 * What the person may do with the guests of the weddings they are on (permission-matrix §5.10). Each private part has a
 * permission of its own, so a screen asks the server for a part only when `canRead` says so. Hiding one is a
 * convenience; the server decides, wedding by wedding.
 *
 *   const { canEdit, needs } = useGuestPermissions();
 */
export function useGuestPermissions(): GuestPermissions {
  const access = useStaffAccess();
  const me = useMe().data;
  const isOpen = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, GUESTS_FEATURE);
  const may = (key: string): boolean => isOpen && access.holds(key);
  const part = (key: string): GuestPartPermission => ({
    canRead: may(`${key}.read`),
    canWrite: may(`${key}.update`),
  });
  return {
    isOff: me !== undefined && !isOpen,
    canOpen: may(`${GUESTS}.read`),
    canCreate: may(`${GUESTS}.create`),
    canEdit: may(`${GUESTS}.update`),
    canRemove: may(`${GUESTS}.delete`),
    canSetAsking: may(`${GUESTS}.create`),
    canAskIdentity: isOpen && access.can("admin.roles.update"),
    needs: part(NEEDS),
    notes: part(NOTES),
    replies: part(ATTENDANCE),
    canReadReplyLog: may(`${REPLIES}.read`),
    calls: {
      canRead: may(`${REPLIES}.read`),
      canWrite: may(`${REPLIES}.read`) && may(`${ATTENDANCE}.update`),
    },
    help: part(HELP),
    rooms: part(ROOMS),
    travel: part(TRAVEL),
    links: {
      canRead: may(`${LINKS}.read`),
      canMake: may(`${LINKS}.read`) && may(`${LINKS}.create`),
      canChange: may(`${LINKS}.update`),
    },
    messages: {
      canRead: may(`${MESSAGES}.read`),
      canSend: may(`${MESSAGES}.create`),
      canChange: may(`${MESSAGES}.update`),
    },
  };
}
