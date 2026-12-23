import type { BudgetLineFinanceView, WeddingProjectStaffView } from "@ampm/core";
import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { contractChip } from "@/features/wedding-contracts/contracts.format";
import { useContractPermissions } from "@/features/wedding-contracts/use-contract-permissions";
import { weddingContractHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

export interface LineContractProps {
  readonly wedding: WeddingProjectStaffView;
  readonly contract: NonNullable<BudgetLineFinanceView["contract"]>;
}

/** The contract that pays for a line: who it is with, where it stands, and the way to it. */
export function LineContract({ wedding, contract }: LineContractProps) {
  const link = usePageLink();
  const canOpen = useContractPermissions(wedding).reads.some((party) => party !== "client");
  const { id, supplierName, status } = contract;
  return (
    <Stack gap={1.5} testID="budget-line-contract">
      <Text variant="label">Contract</Text>
      <Text>{supplierName}</Text>
      <Row gap={2} wrap>
        <StatusChip {...contractChip(status)} size="sm" />
        {canOpen ? (
          <Button
            variant="secondary"
            size="sm"
            iconEnd="arrow-right"
            {...link(weddingContractHref(wedding.id, id))}
            testID="budget-line-contract-open"
          >
            Open the contract
          </Button>
        ) : null}
      </Row>
    </Stack>
  );
}
