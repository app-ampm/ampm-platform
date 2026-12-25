import { useStaffServiceAgreements } from "@ampm/api-client";
import { Text } from "@ampm/ui";

import { AgreementCard } from "./agreement-card";
import { AgreementCreateForm } from "./agreement-create-form";
import { SectionPanel } from "./section-panel";
import { useRecordAccess } from "./use-record-access";

export interface AgreementSectionProps {
  readonly enquiryId: string;
  readonly accountId: string;
}

/** The service agreements on this enquiry: staff draft them, send them, then activate and complete them. */
export function AgreementSection({ enquiryId, accountId }: AgreementSectionProps) {
  const agreements = useStaffServiceAgreements({ hotelEnquiryId: enquiryId });
  const { canCreate } = useRecordAccess("crm.service_agreements");
  return (
    <SectionPanel
      title="Service agreements"
      query={agreements}
      loadingTestID="agreements-loading"
      createLabel="New agreement"
      canCreate={canCreate}
      createForm={(done) => (
        <AgreementCreateForm enquiryId={enquiryId} accountId={accountId} onDone={done} />
      )}
    >
      {({ items }) => (
        <>
          {items.length === 0 ? (
            <Text tone="muted">
              {canCreate
                ? "No agreement yet. Draft one when the client asks for a service."
                : "No agreement yet."}
            </Text>
          ) : null}
          {items.map((agreement) => (
            <AgreementCard key={agreement.id} agreement={agreement} enquiryId={enquiryId} />
          ))}
        </>
      )}
    </SectionPanel>
  );
}
