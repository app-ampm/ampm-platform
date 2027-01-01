import type { HotelEnquiryEventClientView } from "@ampm/core";
import { FactList, Section } from "@ampm/ui";

import { enquiryHistory } from "./enquiry.format";

/**
 * Everything that has happened to an enquiry that the client may see, newest first as the API sends it.
 * Internal events and their authors never reach the client's view.
 */
export function EnquiryActivity({
  events,
}: {
  readonly events: readonly HotelEnquiryEventClientView[];
}) {
  if (events.length === 0) return null;
  return (
    <Section title="So far" testID="enquiry-activity">
      <FactList items={enquiryHistory(events, new Date())} />
    </Section>
  );
}
