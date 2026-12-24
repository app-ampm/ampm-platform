import { useStaffAccess } from "@ampm/api-client";
import type { WeddingContract } from "@ampm/core";
import { Button, InternalPanel, Row, Stack, Text } from "@ampm/ui";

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
        variant="secondary"
        size="sm"
        iconEnd="arrow-right"
        {...link(`/enquiries/${enquiryId}`)}
        testID="contract-enquiry"
      >
        Open the hotel’s enquiry
      </Button>
    </Row>
  );
}

/** What only the team reads of a contract: its notes, and the way to the enquiry it is about. */
export function ContractInternal({ contract }: { readonly contract: WeddingContract }) {
  return (
    <InternalPanel testID="contract-internal">
      <Stack gap={3.5}>
        <Stack>
          <Text variant="label">Notes</Text>
          <Text>{contract.internalNotes ?? "Nothing written yet."}</Text>
        </Stack>
        <OpenEnquiry contract={contract} />
      </Stack>
    </InternalPanel>
  );
}
