import type { BudgetSide, WeddingProjectStaffView } from "@ampm/core";
import { billReach, canMilestones, canPayOut, type BillAction } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

export interface PaymentPermissions {
  /** Whether the wedding has a Payments tab for them. */
  readonly canOpen: boolean;
  /** What the client pays, with the invoices and the money on each part. */
  readonly client: {
    readonly canRead: boolean;
    readonly canAdd: boolean;
    /** Change a part, and all that goes with it: its invoice, and what was paid. */
    readonly canChange: boolean;
    readonly canRemove: boolean;
  };
  /** The bills of the hotels, of the vendors, or of both. */
  readonly bills: {
    readonly reads: readonly BudgetSide[];
    readonly writes: readonly BudgetSide[];
    readonly corrects: readonly BudgetSide[];
    /** Write down what AMPM paid on one. */
    readonly canPay: boolean;
  };
}

/**
 * What the person may do with a wedding's payments (permission-matrix §5.2 and §5.7, D-325): Finance and the Super
 * Admin keep them; Sales and the wedding's Project Manager read what the client pays; the hotel and vendor teams
 * write down the bills of their own side. A finished wedding's money still moves. The server decides.
 *
 *   const { canOpen, client, bills } = usePaymentPermissions(wedding);
 */
export function usePaymentPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "projectLead">,
): PaymentPermissions {
  const principal = useWeddingPrincipal()(wedding);
  const projectId = wedding.id;
  const may = (action: Parameters<typeof canMilestones>[1]): boolean =>
    principal !== null && canMilestones(principal, action, projectId);
  const reach = (action: BillAction): readonly BudgetSide[] =>
    principal ? billReach(principal, action, projectId) : [];
  const canRead = may("read");
  const reads = reach("read");
  return {
    canOpen: canRead || reads.length > 0,
    client: {
      canRead,
      canAdd: may("create"),
      canChange: may("update"),
      canRemove: may("delete"),
    },
    bills: {
      reads,
      writes: reach("create"),
      corrects: reach("update"),
      canPay: principal !== null && canPayOut(principal, projectId),
    },
  };
}
