import type { HotelEnquiryStaffDetailView } from "@ampm/core";

import { PageColumns } from "@/components/page-columns";

import { ActivityComposer } from "./activity-composer";
import { EnquiryActivity } from "./enquiry-activity";
import { EnquiryAgreementWaiting } from "./enquiry-agreement-waiting";
import { EnquiryAskedPanel } from "./enquiry-asked-panel";
import { EnquiryClientPanel } from "./enquiry-client-panel";
import { EnquiryNextCard } from "./enquiry-next-card";
import { isProposalToWrite } from "./enquiry-next-step";
import { EnquiryOwnerPanel } from "./enquiry-owner-panel";
import { EnquiryTeamNote } from "./enquiry-team-note";
import { ProposalsSection } from "./proposals-section";
import { useEnquiryClient } from "./use-enquiry-client";

export interface EnquiryRequestProps {
  readonly enquiry: HotelEnquiryStaffDetailView;
  /** Opens the other part, where the next step's work sometimes is. */
  readonly onOpenBooking: () => void;
}

/**
 * The request itself (ARequestTeam): at the left what has been said, a place to write and the proposal; at the right what
 * they asked for, the one next step and the team's note, then who holds it and how to reach the client.
 */
export function EnquiryRequest({ enquiry, onOpenBooking }: EnquiryRequestProps) {
  const { callName } = useEnquiryClient(enquiry);
  return (
    <PageColumns
      look="close"
      main={
        <>
          <EnquiryActivity enquiry={enquiry} />
          <ActivityComposer enquiry={enquiry} callName={callName} />
          <ProposalsSection
            enquiryId={enquiry.id}
            callName={callName}
            // The next step has the button then.
            hasDraftButton={!isProposalToWrite(enquiry)}
          />
        </>
      }
      side={
        <>
          <EnquiryAskedPanel enquiry={enquiry} />
          <EnquiryNextCard enquiry={enquiry} callName={callName} onOpenBooking={onOpenBooking} />
          <EnquiryAgreementWaiting enquiryId={enquiry.id} callName={callName} />
          <EnquiryTeamNote enquiry={enquiry} />
        </>
      }
      foot={
        <>
          <EnquiryOwnerPanel enquiry={enquiry} />
          <EnquiryClientPanel enquiry={enquiry} />
        </>
      }
    />
  );
}
