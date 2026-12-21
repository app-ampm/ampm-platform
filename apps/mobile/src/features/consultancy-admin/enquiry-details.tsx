import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { Columns, Stack } from "@ampm/ui";

import { EnquiryAskedPanel } from "./enquiry-asked-panel";
import { EnquiryClientPanel } from "./enquiry-client-panel";
import type { EnquiryTab } from "./enquiry-next-step";
import { EnquiryOwnerPanel } from "./enquiry-owner-panel";
import { EnquiryStandingPanel } from "./enquiry-standing-panel";

export interface EnquiryDetailsProps {
  readonly enquiry: HotelEnquiryStaffDetailView;
  readonly onOpenTab: (tab: EnquiryTab) => void;
}

/**
 * Under the enquiry's card: where it stands and its next move, then what the client asked for beside who
 * they are and who on the team holds it. Side by side where the window gives them room.
 */
export function EnquiryDetails({ enquiry, onOpenTab }: EnquiryDetailsProps) {
  return (
    <>
      <EnquiryStandingPanel enquiry={enquiry} onOpenTab={onOpenTab} />
      <Columns at="md" gap={5} align="start">
        <EnquiryAskedPanel enquiry={enquiry} />
        <Stack gap={5}>
          <EnquiryOwnerPanel enquiry={enquiry} />
          <EnquiryClientPanel enquiry={enquiry} />
        </Stack>
      </Columns>
    </>
  );
}
