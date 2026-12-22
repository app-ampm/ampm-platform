import { useRouter } from "expo-router";

import { useStaffEnquiries } from "@ampm/api-client";
import type { PageLink } from "@ampm/ui";

import { EnquiryQueueList } from "./enquiry-queue-list";
import { enquiryHref, queueQuery, type QueueFilter } from "./queue-filter";

/** Opens an enquiry beside the queue: in place on an enquiry's page, replacing the queue's own page. */
function useLinkInPlace(openId: string | undefined, { stage, assignee }: QueueFilter) {
  const router = useRouter();
  return (id: string): PageLink => {
    const href = enquiryHref(id, stage, assignee);
    const onPress = (): void => {
      if (id === openId) return;
      if (openId === undefined) router.replace(href);
      else router.setParams({ id });
    };
    return { href, onPress };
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
  const linkTo = useLinkInPlace(openId, { stage, assignee });
  return (
    <EnquiryQueueList
      enquiries={enquiries}
      stage={stage}
      assignee={assignee}
      openId={openId}
      linkTo={linkTo}
      testID="enquiry-queue-panel"
    />
  );
}
