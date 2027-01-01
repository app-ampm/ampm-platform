import type { ReactNode } from "react";

import { useStaffEnquiries } from "@ampm/api-client";
import { Screen } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { EnquiriesHeader } from "./enquiries-header";
import { EnquiryQueueList } from "./enquiry-queue-list";
import {
  enquiryHref,
  parseQueueAssignee,
  parseQueueStage,
  queueQuery,
  type QueueFilter,
  type QueueParam,
} from "./queue-filter";

export interface StaffEnquiriesListScreenProps {
  readonly tabBar?: ReactNode;
  /** The `stage` search param: the list shows only that pipeline stage. */
  readonly stage?: QueueParam;
  /** The `assignee` search param: only the reader's open enquiries, or the open ones nobody holds. */
  readonly assignee?: QueueParam;
}

/**
 * Every client's hotel requests, longest wait first (ARequestQueue, AmRequestQueue): a column for each stage at a desk,
 * the stages one under another below it, and ivory for what waits on AMPM. A press opens the request's own page, which
 * keeps the filters, so its way back returns to the same list.
 *
 *   <StaffEnquiriesListScreen tabBar={<AppTabBar />} stage={stage} assignee={assignee} />
 */
export function StaffEnquiriesListScreen({
  tabBar,
  stage: stageParam,
  assignee: assigneeParam,
}: StaffEnquiriesListScreenProps) {
  const link = usePageLink();
  const stage = parseQueueStage(stageParam);
  const assignee = parseQueueAssignee(assigneeParam);
  const filter: QueueFilter = { stage, assignee };
  const enquiries = useStaffEnquiries(queueQuery(stage, assignee));
  return (
    <Screen width="wide" tabBar={tabBar} header={<EnquiriesHeader {...filter} />}>
      <EnquiryQueueList
        enquiries={enquiries}
        linkTo={(id) => link(enquiryHref(id, stage, assignee))}
        {...filter}
      />
    </Screen>
  );
}
