import type { BookingMilestoneStaffView } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { weddingContractHref, weddingContractsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

export interface MilestoneWeddingContractProps {
  readonly projectId: string;
  readonly milestone: Pick<BookingMilestoneStaffView, "contractId">;
}

/**
 * The way from a wedding's enquiry to the contract with its hotel (D-324): the one that marked this step done,
 * or the wedding's contracts, where signing one will.
 */
export function MilestoneWeddingContract({
  projectId,
  milestone: { contractId },
}: MilestoneWeddingContractProps) {
  const link = usePageLink();
  return (
    <>
      {contractId ? null : (
        <Text variant="bodySmall" tone="body">
          The hotel’s contract is kept with the wedding. Marking it as signed there marks this done.
        </Text>
      )}
      <Row>
        <Button
          variant="secondary"
          size="sm"
          iconEnd="arrow-right"
          {...link(
            contractId
              ? weddingContractHref(projectId, contractId)
              : weddingContractsHref(projectId),
          )}
          testID="milestone-wedding-contract"
        >
          {contractId ? "Open the contract" : "Go to the wedding’s contracts"}
        </Button>
      </Row>
    </>
  );
}
