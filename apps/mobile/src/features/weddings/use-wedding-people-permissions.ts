import { isFeatureOn, useMe, useStaffAccess } from "@ampm/api-client";
import { GUESTS_FEATURE, type WeddingProjectStaffView } from "@ampm/core";

import { useMayOnWedding } from "./use-wedding-permissions";

const TEAM = "projects.members";
const FAMILY = "projects.project_members_client_users";

export interface WeddingPeoplePermissions {
  /** Whether either list is theirs to see, so the wedding has a People tab for them. */
  readonly canOpen: boolean;
  readonly team: {
    readonly canRead: boolean;
    readonly canAdd: boolean;
    readonly canRemove: boolean;
    /** Give the wedding to someone on its team to run. */
    readonly canHandOver: boolean;
    /** Let somebody open the guests' identity documents: whoever changes what a role may do (P-5, D-392). */
    readonly canLetIdentity: boolean;
  };
  readonly family: {
    readonly canRead: boolean;
    readonly canInvite: boolean;
    readonly canInviteAgain: boolean;
    readonly canRemove: boolean;
  };
}

/**
 * What the person may do with the people on a wedding: two rows of permission-matrix §5.5, AMPM's team and
 * the family's representatives. A closed wedding takes nobody new. The server decides.
 *
 *   const { team, family } = useWeddingPeoplePermissions(wedding);
 */
export function useWeddingPeoplePermissions(
  wedding: WeddingProjectStaffView,
): WeddingPeoplePermissions {
  const mayOn = useMayOnWedding();
  const access = useStaffAccess();
  const isGuestListOn = isFeatureOn(useMe().data, GUESTS_FEATURE);
  const may = (key: string): boolean => mayOn(key)(wedding);
  const isOpen = wedding.status !== "closed";
  const team = {
    canRead: may(`${TEAM}.read`),
    canAdd: isOpen && may(`${TEAM}.create`),
    canRemove: may(`${TEAM}.delete`),
    canHandOver: isOpen && may("projects.wedding_projects.update"),
    canLetIdentity: isGuestListOn && access.can("admin.roles.update"),
  };
  const family = {
    canRead: may(`${FAMILY}.read`),
    canInvite: isOpen && may(`${FAMILY}.create`),
    canInviteAgain: isOpen && may(`${FAMILY}.update`),
    canRemove: may(`${FAMILY}.delete`),
  };
  return { canOpen: team.canRead || family.canRead, team, family };
}
