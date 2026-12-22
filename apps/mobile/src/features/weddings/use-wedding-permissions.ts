import { isFeatureOn, staffPolicyPrincipal, useMe, useStaffAccess } from "@ampm/api-client";
import {
  WEDDINGS_FEATURE,
  type WeddingProjectStaffView,
  type WeddingProjectSummary,
} from "@ampm/core";

import { openMoves, type WeddingVerb } from "./wedding-moves";

const WEDDINGS = "projects.wedding_projects";
const NOTES = "projects.project_internal_notes";

type Wedding = Pick<WeddingProjectSummary, "id" | "projectLead">;

export interface WeddingPermissions {
  /** Known to be switched off, so nobody has any (D-306); false until `/me` answers. */
  readonly isOff: boolean;
  /** Whether the person sees every wedding, or only those they work on. */
  readonly reachesAll: boolean;
  /** Never while weddings are switched off. */
  readonly canCreate: boolean;
  readonly canEdit: (wedding: Wedding) => boolean;
  readonly canEditNotes: (wedding: Wedding) => boolean;
  /** What they may do about where it stands (§7): start planning, hold, resume. */
  readonly movesOf: (wedding: WeddingProjectStaffView) => readonly WeddingVerb[];
}

/**
 * What the person may do with weddings (permission-matrix §5.5). A Project Manager changes the weddings
 * they are on: one they run, or one `/me` lists them on. Hiding a button is a convenience; the server
 * decides.
 *
 *   const { canCreate, canEdit } = useWeddingPermissions();
 */
export function useWeddingPermissions(): WeddingPermissions {
  const access = useStaffAccess();
  const me = useMe().data;
  const isOn = ({ id, projectLead }: Wedding): boolean =>
    projectLead.id === me?.principal.userId ||
    (me?.memberships.some(({ projectId }) => projectId === id) ?? false);
  const may = (key: string) => (wedding: Wedding) =>
    access.can(key) || (access.holds(key) && isOn(wedding));
  const isOpen = isFeatureOn(me, WEDDINGS_FEATURE);
  const principal = me ? staffPolicyPrincipal(me) : null;
  const movesOf = (wedding: WeddingProjectStaffView): readonly WeddingVerb[] =>
    openMoves(
      principal && { ...principal, projectIds: isOn(wedding) ? [wedding.id] : [] },
      wedding,
    );
  return {
    isOff: me !== undefined && !isOpen,
    reachesAll: access.can(`${WEDDINGS}.read`),
    canCreate: isOpen && access.holds(`${WEDDINGS}.create`),
    canEdit: may(`${WEDDINGS}.update`),
    canEditNotes: may(`${NOTES}.update`),
    movesOf,
  };
}
