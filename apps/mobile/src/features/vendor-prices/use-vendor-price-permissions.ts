import type { VendorOptionItem, VendorProposalItem, WeddingProjectStaffView } from "@ampm/core";
import { can } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const QUOTES = "budget.vendor_quotes";
const PRICES = "vendors.vendor_proposals_client_amounts";
const COST = "vendors.vendor_proposals_internal_cost";
const ON_BEHALF = "approvals.decisions.create_on_behalf";

/** What the person may do with the price of one vendor as its versions stand. */
export interface PriceRights {
  /** Begin a version: the first, or one after a version that is no draft. */
  readonly canWrite: boolean;
  /** Change the draft, and put a file beside it. */
  readonly canEdit: boolean;
  /** Show the draft to the family; they have to know of the vendor first. */
  readonly canShare: boolean;
  readonly canTakeBack: boolean;
  /** Write down what the family said of the one that waits. */
  readonly canRecord: boolean;
}

export interface VendorPricePermissions {
  readonly readsPrices: boolean;
  /** Read what a vendor's work costs AMPM, and what that leaves. */
  readonly readsCost: boolean;
  readonly setsCost: boolean;
  readonly readsQuotes: boolean;
  /** Write down, put right and take off what a vendor asked for. */
  readonly keepsQuotes: boolean;
  readonly rightsOn: (
    option: VendorOptionItem,
    versions: readonly VendorProposalItem[],
  ) => PriceRights;
}

/** Whether its price is still a question: one under contract is settled, and one that is gone has none. */
export const isOpenOption = ({ status }: VendorOptionItem): boolean =>
  status === "option" || status === "shortlisted" || status === "selected";

/**
 * What the person may do with what a wedding's vendors ask and what its family is offered (permission-matrix §5.7,
 * §5.8, D-332): the Vendor Coordinator writes both, the wedding's Project Manager may change a draft and share it,
 * Finance only reads, and the creative team reads the price alone. The family hears nothing while a wedding is on
 * hold, and nothing changes on a finished one. The server decides.
 *
 *   const { readsCost, rightsOn } = useVendorPricePermissions(wedding);
 */
export function useVendorPricePermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): VendorPricePermissions {
  const principal = useWeddingPrincipal()(wedding);
  const projectId = wedding.id;
  const may = (key: string): boolean => principal !== null && can(principal, key, { projectId });
  const isOpen = wedding.status !== "closed";
  const isUnderWay = isOpen && wedding.status !== "on_hold";
  const rightsOn = (
    option: VendorOptionItem,
    versions: readonly VendorProposalItem[],
  ): PriceRights => {
    const isAsked = isOpen && isOpenOption(option);
    const hasDraft = versions.some(({ status }) => status === "draft");
    const isWaiting = versions.some(({ status }) => status === "shared");
    return {
      canWrite: isAsked && !hasDraft && may(`${PRICES}.create`),
      canEdit: isAsked && hasDraft && may(`${PRICES}.update`),
      canShare:
        isAsked && isUnderWay && hasDraft && option.presentedAt !== null && may(`${PRICES}.share`),
      canTakeBack: isOpen && isWaiting && may(`${PRICES}.share`),
      canRecord: isUnderWay && isWaiting && may(ON_BEHALF),
    };
  };
  return {
    readsPrices: may(`${PRICES}.read`),
    readsCost: may(`${COST}.read`),
    setsCost: may(`${COST}.update`),
    readsQuotes: may(`${QUOTES}.read`),
    keepsQuotes: isOpen && may(`${QUOTES}.update`),
    rightsOn,
  };
}
