import type { BudgetLineFinanceView, WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import type { FactRow } from "@/components/fact-rows";
import { contractChip } from "@/features/wedding-contracts/contracts.format";
import { useContractPermissions } from "@/features/wedding-contracts/use-contract-permissions";
import { weddingContractHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

/** The contract that pays for a line: who it is with, where it stands, and the way to it. */
export function useContractFact(
  wedding: WeddingProjectStaffView,
  contract: BudgetLineFinanceView["contract"],
): FactRow | null {
  const link = usePageLink();
  const canOpen = useContractPermissions(wedding).reads.some((party) => party !== "client");
  if (!contract) return null;
  const { id, supplierName, status } = contract;
  return {
    key: "contract",
    label: "Contract",
    value: supplierName,
    detail: contractChip(status).label,
    trailing: canOpen ? (
      <Button
        variant="link"
        size="sm"
        {...link(weddingContractHref(wedding.id, id))}
        accessibilityLabel={`Open the contract with ${supplierName}`}
        testID="budget-line-contract-open"
      >
        Open
      </Button>
    ) : undefined,
  };
}
