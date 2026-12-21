import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { Stack } from "@ampm/ui";

import { EnquiryAbout } from "./enquiry-about";
import { EnquiryStanding } from "./enquiry-standing";

/**
 * An enquiry in short, for staff previewing what the client sees (D-236): how far it has come and what
 * was asked for, with nothing to edit.
 */
export function EnquirySummary({ enquiry }: { readonly enquiry: HotelEnquiryClientDetailView }) {
  return (
    <Stack gap={4} testID="enquiry-summary">
      <EnquiryStanding enquiry={enquiry} />
      <EnquiryAbout enquiry={enquiry} />
    </Stack>
  );
}
