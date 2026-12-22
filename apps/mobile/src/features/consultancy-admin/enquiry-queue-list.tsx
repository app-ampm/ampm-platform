import type { useStaffEnquiries } from "@ampm/api-client";
import { Stack, Text, type PageLink } from "@ampm/ui";

import { EnquiryQueueCard } from "./enquiry-queue-card";
import { EnquiryQueueStates } from "./enquiry-queue-states";
import type { QueueFilter } from "./queue-filter";
import { useHotelPlaces } from "./use-hotel-places";

export interface EnquiryQueueListProps extends QueueFilter {
  readonly enquiries: ReturnType<typeof useStaffEnquiries>;
  /** The enquiry open beside the list; none on a phone. */
  readonly openId?: string | undefined;
  readonly linkTo: (enquiryId: string) => PageLink;
  readonly testID?: string | undefined;
}

/**
 * The enquiries as cards in the API's order, or why there are none: longest wait first, what waits on
 * AMPM before what waits on others, what is done last. When there are more than the API hands over, the
 * foot of the list says how to reach them.
 */
export function EnquiryQueueList({
  enquiries,
  stage,
  assignee,
  openId,
  linkTo,
  testID,
}: EnquiryQueueListProps) {
  const placeOf = useHotelPlaces();
  return (
    <Stack gap={2.5} testID={testID}>
      <EnquiryQueueStates enquiries={enquiries} stage={stage} assignee={assignee}>
        {(page) => (
          <>
            {page.items.map((enquiry) => (
              <EnquiryQueueCard
                key={enquiry.id}
                enquiry={enquiry}
                place={placeOf(enquiry.hotelId)}
                now={Date.now()}
                selected={enquiry.id === openId}
                {...linkTo(enquiry.id)}
              />
            ))}
            {page.nextCursor === null ? null : (
              <Text tone="muted" className="px-2 text-sm">
                These have waited longest. Choose a stage to see the rest.
              </Text>
            )}
          </>
        )}
      </EnquiryQueueStates>
    </Stack>
  );
}
