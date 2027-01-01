import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { Section } from "@ampm/ui";

import { ActivityEntryForm } from "./activity-entry-form";
import { useCanWorkEnquiry } from "./use-can-work-enquiry";

export interface ActivityComposerProps {
  readonly enquiry: Pick<HotelEnquiryStaffDetailView, "id" | "status">;
  /** What the client is called: "Ananya". */
  readonly callName: string;
}

/**
 * The writing side of a request (TW-27; ARequestTeam's "Write something"): what the hotel said, a note for the team or
 * words for the client. Nothing for a reader who may not work the request, and nothing on a closed one, whose history is
 * done; the server refuses both.
 *
 *   <ActivityComposer enquiry={enquiry} callName="Ananya" />
 */
export function ActivityComposer({ enquiry, callName }: ActivityComposerProps) {
  if (!useCanWorkEnquiry(enquiry)) return null;
  return (
    <Section title="Write something" testID="activity-composer">
      <ActivityEntryForm enquiry={enquiry} callName={callName} />
    </Section>
  );
}
