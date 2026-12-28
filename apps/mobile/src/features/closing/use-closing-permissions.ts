import { isFeatureOn, useMe } from "@ampm/api-client";
import {
  closingKey,
  isWeddingOver,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type ClosingKey,
  type FinalAccountStatus,
  type WeddingProjectStaffView,
} from "@ampm/core";
import {
  can,
  canTransition,
  CLOSING_ITEMS,
  mayOnClosing,
  type PolicyPrincipal,
} from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

import type { ArchivingRights } from "./archiving.format";

export interface AccountPermissions {
  readonly canRead: boolean;
  readonly canPrepare: boolean;
  readonly canApprove: boolean;
  /** Send back one that waits for a yes. */
  readonly canSendBack: boolean;
  /** Take back the yes it had. */
  readonly canTakeBack: boolean;
}

export interface ListPermissions {
  /** Some of its items are theirs. */
  readonly canRead: boolean;
  /** Tick an item, or ask to leave it out: only while the wedding is being closed. */
  readonly canSettle: (key: ClosingKey) => boolean;
  /** Answer whether an item may stay open. */
  readonly canAnswer: boolean;
  readonly canClose: boolean;
  readonly canReopen: boolean;
}

export interface FamilySidePermissions {
  /** The link to the family's photos: put in only while the wedding is being closed. */
  readonly canReadPhotos: boolean;
  readonly canSetPhotos: boolean;
  /** Take away a link that doesn't belong there: once it is closed, that is all that can be done with it. */
  readonly canDropPhotos: boolean;
  readonly canReadFeedback: boolean;
}

/** What becomes of it once it is closed; nobody has any of it before (D-429). */
export interface ArchivingPermissions extends ArchivingRights {
  readonly canRead: boolean;
}

export interface ClosingPermissions {
  readonly canOpen: boolean;
  /** What the family has, and says, once the wedding is over; nobody has any of it before (D-428). */
  readonly family: FamilySidePermissions;
  readonly account: AccountPermissions;
  readonly list: ListPermissions;
  readonly archiving: ArchivingPermissions;
}

type Wedding = Pick<WeddingProjectStaffView, "id" | "status">;
type Holder = PolicyPrincipal | null;

function accountOf(principal: Holder, { id: projectId, status }: Wedding): AccountPermissions {
  const context = { projectId };
  const canRead = principal !== null && can(principal, "budget.final_accounts.read", context);
  const moves = (from: FinalAccountStatus, to: FinalAccountStatus): boolean =>
    canRead &&
    status !== "closed" &&
    canTransition(principal, "final_account", from, to, context) !== null;
  return {
    canRead,
    canPrepare: moves("draft", "reconciled"),
    canApprove: moves("reconciled", "approved"),
    canSendBack: moves("reconciled", "draft"),
    canTakeBack: moves("approved", "draft"),
  };
}

function listOf(principal: Holder, { id: projectId, status }: Wedding): ListPermissions {
  const context = { projectId };
  const isClosing = status === "closure";
  const may = (entity: "wedding_project" | "check_exception", from: string, to: string): boolean =>
    principal !== null && canTransition(principal, entity, from, to, context) !== null;
  const reads = (key: ClosingKey): boolean =>
    principal !== null && mayOnClosing(principal, "read", key, projectId);
  return {
    canRead: closingKey.options.some(reads),
    canSettle: (key) =>
      isClosing && principal !== null && mayOnClosing(principal, "update", key, projectId),
    canAnswer: isClosing && may("check_exception", "asked", "allowed"),
    canClose: isClosing && may("wedding_project", "closure", "closed"),
    canReopen: status === "closed" && may("wedding_project", "closed", "closure"),
  };
}

function familyOf(principal: Holder, { id: projectId, status }: Wedding): FamilySidePermissions {
  const isReader = principal !== null && isWeddingOver(status);
  const onPhotos = (action: "read" | "update"): boolean =>
    isReader && mayOnClosing(principal, action, "photos_delivered", projectId);
  return {
    canReadPhotos: onPhotos("read"),
    canSetPhotos: status === "closure" && onPhotos("update"),
    canDropPhotos: status === "closed" && onPhotos("update"),
    canReadFeedback: isReader && can(principal, "closure.client_feedback.read", { projectId }),
  };
}

function archivingOf(principal: Holder, { id: projectId, status }: Wedding): ArchivingPermissions {
  const isReader = principal !== null && status === "closed";
  const context = { projectId };
  return {
    canRead: isReader && can(principal, `${CLOSING_ITEMS}.read`, context),
    canAsk: isReader && can(principal, `${CLOSING_ITEMS}.update`, context),
    canDecide: isReader && can(principal, "closure.archive_project_after_window.approve", context),
  };
}

/**
 * What the person may do about closing a wedding (permission-matrix §5.7, §5.15, §7, notes 50 to 52, D-426 to D-429): every
 * role ticks the items it settles, Finance, the Super Admin and its Project Manager have the final account, and the last
 * two close it. Sales reads what its family said of it. The server decides.
 *
 *   const { canOpen, account, list, family, archiving } = useClosingPermissions(wedding);
 */
export function useClosingPermissions(wedding: Wedding): ClosingPermissions {
  const me = useMe().data;
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, WEDDING_DAY_FEATURE);
  const known = useWeddingPrincipal()(wedding);
  const principal = isOn ? known : null;
  const [account, list] = [accountOf(principal, wedding), listOf(principal, wedding)];
  const [family, archiving] = [familyOf(principal, wedding), archivingOf(principal, wedding)];
  const canOpen = account.canRead || list.canRead || family.canReadFeedback;
  return { canOpen, account, list, family, archiving };
}
