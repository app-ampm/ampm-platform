import type { BudgetLineInternalView, WeddingProjectStaffView } from "@ampm/core";
import {
  budgetReach,
  can,
  canCorrectApprovedAmount,
  costEntryReach,
  costReach,
  reachesLine,
  type BudgetReach,
} from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

import { canBeAsked } from "./budget-groups";

type Line = BudgetLineInternalView;

/** What the person may do with one line as it stands. */
export interface LineRights {
  readonly canEdit: boolean;
  readonly readsCost: boolean;
  /** Set what it costs AMPM. */
  readonly canEditCost: boolean;
  /** Choose who AMPM buys it from: only for someone who works on every line. */
  readonly canChooseSide: boolean;
  readonly canShow: boolean;
  /** Keep it to the team again; never once the family was asked about it. */
  readonly canHide: boolean;
  readonly canAsk: boolean;
  readonly canTakeBack: boolean;
  readonly canCorrect: boolean;
  readonly canRemove: boolean;
  /** Read what was spent on it, cost by cost. */
  readonly readsSpent: boolean;
  /** Write down one more cost. */
  readonly canAddSpent: boolean;
  /** Put right or take off one that is written down. */
  readonly canCorrectSpent: boolean;
}

export interface BudgetPermissions {
  /** Whether the wedding has a Budget tab for them. */
  readonly canOpen: boolean;
  /** Whether they read what any of the lines cost AMPM. */
  readonly readsCosts: boolean;
  readonly canAdd: boolean;
  readonly rightsOn: (line: Line) => LineRights;
  /** The same for a line that is not there yet. */
  readonly newLineRights: Pick<LineRights, "canEditCost" | "canChooseSide">;
}

const NOTHING: BudgetReach = { all: false, sides: [] };
const reachesAny = ({ all, sides }: BudgetReach): boolean => all || sides.length > 0;

/** What the person reaches of the budget and of its costs, and what else they may do with it. */
function useReaches(wedding: WeddingProjectStaffView) {
  const principal = useWeddingPrincipal()(wedding);
  const projectId = wedding.id;
  const lines = (action: "create" | "read" | "update" | "delete" | "share"): BudgetReach =>
    principal ? budgetReach(principal, action, projectId) : NOTHING;
  const costs = (action: "read" | "update"): BudgetReach =>
    principal ? costReach(principal, action, projectId) : NOTHING;
  const spent = (action: "create" | "read" | "update"): BudgetReach =>
    principal ? costEntryReach(principal, action, projectId) : NOTHING;
  const about = { projectId, subjects: ["budget_line"] } as const;
  return {
    lines,
    costs,
    spent,
    asks: principal !== null && can(principal, "creative.approvals.create", about),
    corrects: principal !== null && canCorrectApprovedAmount(principal),
  };
}

/**
 * What the person may do with a wedding's budget (permission-matrix §5.7, D-322): the hotel team works on what
 * hotels sell and the vendor team on what vendors do, and only Finance corrects an amount the family approved.
 * Nothing changes on a finished wedding, and the family is asked nothing while one is on hold. The server decides.
 *
 *   const { canAdd, rightsOn } = useBudgetPermissions(wedding);
 *   const { canEdit, canAsk } = rightsOn(line);
 */
export function useBudgetPermissions(wedding: WeddingProjectStaffView): BudgetPermissions {
  const { lines, costs, spent, asks, corrects } = useReaches(wedding);
  const { status } = wedding;
  const isOpen = status !== "closed";
  const rightsOn = (line: Line): LineRights => {
    const { side, clientVisible, vendorsAsked } = line;
    const isVendorAsked = vendorsAsked.length > 0;
    const isWaiting = line.status === "proposed";
    const isTheirs = isWaiting || line.approved !== null;
    const canEdit = isOpen && reachesLine(lines("update"), side);
    const shares = isOpen && reachesLine(lines("share"), side);
    return {
      canEdit,
      readsCost: reachesLine(costs("read"), side),
      canEditCost: canEdit && reachesLine(costs("update"), side),
      canChooseSide: lines("update").all && !isVendorAsked,
      canShow: shares && !clientVisible,
      canHide: shares && clientVisible && !isTheirs,
      canAsk: asks && isOpen && status !== "on_hold" && canBeAsked(line),
      canTakeBack: asks && isOpen && isWaiting,
      canCorrect: canEdit && corrects && !isWaiting && line.approved !== null,
      canRemove: isOpen && reachesLine(lines("delete"), side) && !isTheirs && !isVendorAsked,
      readsSpent: reachesLine(spent("read"), side),
      canAddSpent: isOpen && reachesLine(spent("create"), side),
      canCorrectSpent: isOpen && reachesLine(spent("update"), side),
    };
  };
  return {
    canOpen: reachesAny(lines("read")),
    readsCosts: reachesAny(costs("read")),
    canAdd: isOpen && reachesAny(lines("create")),
    rightsOn,
    newLineRights: { canEditCost: costs("update").all, canChooseSide: lines("create").all },
  };
}
