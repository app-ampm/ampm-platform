import { useStaffServiceAgreements } from "@ampm/api-client";
import { capitalised } from "@ampm/core";

import { NotePanel } from "@/components/note-panel";

export interface EnquiryAgreementWaitingProps {
  readonly enquiryId: string;
  /** What the client is called: "Ananya". */
  readonly callName: string;
}

/**
 * Beside the next step (ARequestTeam's "Before you negotiate"): a paid service was offered and the client has not
 * accepted its fee yet, so its work must wait. Nothing while none is with them, or for a role that reads no agreements.
 * Once they accept, `EnquiryAgreementNotice` says so at the top of the page.
 */
export function EnquiryAgreementWaiting({ enquiryId, callName }: EnquiryAgreementWaitingProps) {
  const agreements = useStaffServiceAgreements({ hotelEnquiryId: enquiryId });
  const sent = agreements.data?.items.find(({ status }) => status === "sent");
  if (!sent) return null;
  return (
    <NotePanel
      icon="alert-circle"
      title="Before you start the paid work"
      text={`${capitalised(callName)} hasn’t accepted the ${sent.serviceName} agreement yet. Wait for their yes.`}
      testID="enquiry-agreement-waiting"
    />
  );
}
