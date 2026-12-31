import type { HotelEnquiryStaffDetailView } from "@ampm/core";

import { PageColumns } from "@/components/page-columns";

import { AgreementSection } from "./enquiry-agreements";
import { MilestonesSection } from "./milestones-section";
import { VisitsSection } from "./visits-section";

/**
 * The booking side of a request, which only the team works: the site visits and the milestones as they follow each
 * other, and beside them (first of all on a phone) the agreements the paid work stands on.
 */
export function EnquiryBooking({ enquiry }: { readonly enquiry: HotelEnquiryStaffDetailView }) {
  return (
    <PageColumns
      look="close"
      isSideFirst
      main={
        <>
          <VisitsSection enquiryId={enquiry.id} />
          <MilestonesSection enquiryId={enquiry.id} />
        </>
      }
      side={<AgreementSection enquiryId={enquiry.id} accountId={enquiry.accountId} />}
    />
  );
}
