import { isFeatureOn, useMe } from "@ampm/api-client";
import {
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type FinalAccountStatus,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { can, canTransition } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

export interface AccountPermissions {
  readonly canRead: boolean;
  readonly canPrepare: boolean;
  readonly canApprove: boolean;
  /** Send back one that waits for a yes. */
  readonly canSendBack: boolean;
  /** Take back the yes it had. */
  readonly canTakeBack: boolean;
}

export interface ClosingPermissions {
  readonly canOpen: boolean;
  readonly account: AccountPermissions;
}

/**
 * What the person may do about closing a wedding (permission-matrix §5.7, §7, note 50, D-426): Finance, the Super Admin
 * and its Project Manager read the final account and prepare it; the first two approve it. The server decides.
 *
 *   const { canOpen, account } = useClosingPermissions(wedding);
 */
export function useClosingPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status">,
): ClosingPermissions {
  const me = useMe().data;
  const principal = useWeddingPrincipal()(wedding);
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, WEDDING_DAY_FEATURE);
  const context = { projectId: wedding.id };
  const canRead =
    isOn && principal !== null && can(principal, "budget.final_accounts.read", context);
  const moves = (from: FinalAccountStatus, to: FinalAccountStatus): boolean =>
    canRead &&
    wedding.status !== "closed" &&
    canTransition(principal, "final_account", from, to, context) !== null;
  return {
    canOpen: canRead,
    account: {
      canRead,
      canPrepare: moves("draft", "reconciled"),
      canApprove: moves("reconciled", "approved"),
      canSendBack: moves("reconciled", "draft"),
      canTakeBack: moves("approved", "draft"),
    },
  };
}
