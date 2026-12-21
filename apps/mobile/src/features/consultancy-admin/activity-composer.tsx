import { useState } from "react";

import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { ActivityEntryForm } from "./activity-entry-form";
import { useCanWorkEnquiry } from "./use-can-work-enquiry";

/**
 * The writing side of an enquiry's activity (TW-27): add a hotel's reply, a negotiation note or an update
 * for the client. Nothing for a reader who may not work the enquiry, and nothing on a closed one, whose
 * history is done; the server refuses both.
 *
 *   <ActivityComposer enquiry={enquiry} />
 */
export function ActivityComposer({
  enquiry,
}: {
  readonly enquiry: Pick<HotelEnquiryStaffDetailView, "id" | "status">;
}) {
  const [open, setOpen] = useState(false);
  if (!useCanWorkEnquiry(enquiry)) return null;
  if (open) return <ActivityEntryForm enquiry={enquiry} onDone={() => setOpen(false)} />;
  return (
    <Button variant="secondary" size="sm" icon="plus" onPress={() => setOpen(true)}>
      Add to activity
    </Button>
  );
}
