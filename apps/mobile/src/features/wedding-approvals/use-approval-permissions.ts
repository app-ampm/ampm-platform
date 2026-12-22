import type { WeddingProjectStaffView } from "@ampm/core";

import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";

const APPROVALS = "creative.approvals";
const ON_BEHALF = "approvals.decisions.create_on_behalf";

export interface ApprovalPermissions {
  /** Whether the wedding has an Approvals tab for them. */
  readonly canOpen: boolean;
  /** Remind the family, and move the day they are asked to answer by. */
  readonly canChase: boolean;
  /** Write down an answer someone gave outside the app. */
  readonly canRecord: boolean;
}

/**
 * What the person may do with what a wedding's family is asked (permission-matrix §5.8, P-9). The family
 * can't answer while a wedding is on hold or once it is finished, so nobody chases them then or answers for
 * them. The server decides.
 *
 *   const { canOpen, canChase, canRecord } = useApprovalPermissions(wedding);
 */
export function useApprovalPermissions(wedding: WeddingProjectStaffView): ApprovalPermissions {
  const mayOn = useMayOnWedding();
  const may = (key: string): boolean => mayOn(key)(wedding);
  const isUnderWay = wedding.status !== "closed" && wedding.status !== "on_hold";
  return {
    canOpen: may(`${APPROVALS}.read`),
    canChase: isUnderWay && may(`${APPROVALS}.update`),
    canRecord: isUnderWay && may(ON_BEHALF),
  };
}
