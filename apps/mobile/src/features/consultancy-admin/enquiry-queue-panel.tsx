import { useRouter } from "expo-router";

import { useStaffEnquiries } from "@ampm/api-client";

import { EnquiryQueueList } from "./enquiry-queue-list";
import { enquiryHref, queueQuery, type QueueFilter } from "./queue-filter";

/** Opens an enquiry beside the queue: in place on an enquiry's page, replacing the queue's own page. */
function useOpenInPlace(openId: string | undefined, { stage, assignee }: QueueFilter) {
  const router = useRouter();
  return (id: string): void => {
    if (id === openId) return;
    if (openId === undefined) router.replace(enquiryHref(id, stage, assignee));
    else router.setParams({ id });
  };
}

/**
 * The enquiries beside the open one at a desk (Admin-Enquiries). Choosing one changes the open enquiry in
 * place, at its own address: on an enquiry's page the route's id changes (no new screen, so the list
 * keeps its scroll and Back does not walk through every enquiry viewed); on the queue's own page, before
 * the first enquiry has opened, that page is replaced. Choosing the one already open does nothing.
 */
export function EnquiryQueuePanel({
  openId,
  stage,
  assignee,
}: QueueFilter & { readonly openId: string | undefined }) {
  const enquiries = useStaffEnquiries(queueQuery(stage, assignee));
  const onOpen = useOpenInPlace(openId, { stage, assignee });
  return (
    <EnquiryQueueList
      enquiries={enquiries}
      stage={stage}
      assignee={assignee}
      openId={openId}
      onOpen={onOpen}
      testID="enquiry-queue-panel"
    />
  );
}
