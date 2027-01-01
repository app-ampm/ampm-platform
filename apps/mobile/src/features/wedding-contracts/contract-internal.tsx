import { useStaffAccess } from "@ampm/api-client";
import type { WeddingContract } from "@ampm/core";
import { Button, InternalPanel, Row, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { costText } from "@/features/wedding-budget/budget.format";
import { usePageLink } from "@/navigation/use-page-link";

import { isWithSupplier } from "./contracts.format";

/** The enquiry with that hotel, whose "Contract signed" step signing it marks done. */
function OpenEnquiry({ contract }: { readonly contract: WeddingContract }) {
  const link = usePageLink();
  const canRead = useStaffAccess().holds("consultancy.enquiries.read");
  const enquiryId = isWithSupplier(contract) ? contract.enquiryId : null;
  if (!enquiryId || !canRead) return null;
  return (
    <Row>
      <Button
        variant="link"
        size="sm"
        {...link(`/enquiries/${enquiryId}`)}
        testID="contract-enquiry"
      >
        Open the hotel’s enquiry
      </Button>
    </Row>
  );
}

/** What only the team reads of a contract: what AMPM pays, its notes, and the way to the enquiry it is about. */
export function ContractInternal({ contract }: { readonly contract: WeddingContract }) {
  const isOurs = isWithSupplier(contract);
  const notes = contract.internalNotes ?? "Nothing written yet.";
  return (
    <InternalPanel
      label={
        isOurs ? "What we pay. The family never sees this" : "Our notes. The family never sees this"
      }
      testID="contract-internal"
    >
      {isOurs ? (
        <FactRows
          isNarrow
          items={[{ key: "cost", label: "We pay", value: costText(contract.cost) }]}
        />
      ) : null}
      <Text className="text-md">{notes}</Text>
      <OpenEnquiry contract={contract} />
    </InternalPanel>
  );
}
