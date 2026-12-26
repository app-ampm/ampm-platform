import { isFeatureOn, staffPolicyPrincipal, useMe, useStaffAccess } from "@ampm/api-client";
import {
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type MeResponse,
  type WeddingProjectStaffView,
  type WeddingProjectSummary,
} from "@ampm/core";
import type { PolicyPrincipal } from "@ampm/policy";

import { openMoves, type WeddingVerb } from "./wedding-moves";

const WEDDINGS = "projects.wedding_projects";
const NOTES = "projects.project_internal_notes";

type Wedding = Pick<WeddingProjectSummary, "id" | "projectLead">;
/** A wedding known by its id alone is weighed by who `/me` lists on it. */
type WeddingId = Pick<Wedding, "id"> & Partial<Pick<Wedding, "projectLead">>;

const isOnWedding = (me: MeResponse | undefined, { id, projectLead }: WeddingId): boolean =>
  me !== undefined &&
  (projectLead?.id === me.principal.userId ||
    me.memberships.some(({ projectId }) => projectId === id));

export interface WeddingPermissions {
  /** Known to be switched off, so nobody has any (D-306); false until `/me` answers. */
  readonly isOff: boolean;
  /** Whether the person sees every wedding, or only those they work on. */
  readonly reachesAll: boolean;
  /** Never while weddings are switched off. */
  readonly canCreate: boolean;
  readonly canEdit: (wedding: Wedding) => boolean;
  readonly canEditNotes: (wedding: Wedding) => boolean;
  /** What they may do about where it stands (§7): start planning, hold, resume, and set it live on the day. */
  readonly movesOf: (wedding: WeddingProjectStaffView) => readonly WeddingVerb[];
}

/**
 * Whether the person holds a key for one wedding: on every wedding, or on those they are on, which are one
 * they run and one `/me` lists them on.
 *
 *   const may = useMayOnWedding();
 *   may("projects.members.create")(wedding);
 */
export function useMayOnWedding(): (key: string) => (wedding: Wedding) => boolean {
  const access = useStaffAccess();
  const me = useMe().data;
  return (key) => (wedding) => access.can(key) || (access.holds(key) && isOnWedding(me, wedding));
}

/**
 * The person as the policy engine weighs them on one wedding, for a right it narrows to some fields or a
 * move between statuses; null until `/me` answers.
 *
 *   const principal = useWeddingPrincipal()(wedding);
 *   principal !== null && can(principal, "functions.functions.update", { projectId: wedding.id });
 *
 * Null for a record on no wedding (a plain enquiry): the person as they are off every wedding.
 */
export function useWeddingPrincipal(): (wedding: WeddingId | null) => PolicyPrincipal | null {
  const me = useMe().data;
  const principal = me ? staffPolicyPrincipal(me) : null;
  return (wedding) =>
    principal && {
      ...principal,
      projectIds: wedding && isOnWedding(me, wedding) ? [wedding.id] : [],
    };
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
  const may = useMayOnWedding();
  const isOpen = isFeatureOn(me, WEDDINGS_FEATURE);
  const principalOn = useWeddingPrincipal();
  const movesOf = (wedding: WeddingProjectStaffView): readonly WeddingVerb[] =>
    openMoves(principalOn(wedding), wedding, isFeatureOn(me, WEDDING_DAY_FEATURE));
  return {
    isOff: me !== undefined && !isOpen,
    reachesAll: access.can(`${WEDDINGS}.read`),
    canCreate: isOpen && access.holds(`${WEDDINGS}.create`),
    canEdit: may(`${WEDDINGS}.update`),
    canEditNotes: may(`${NOTES}.update`),
    movesOf,
  };
}
