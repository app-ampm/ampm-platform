import { useRouter } from "expo-router";

import { Screen } from "@ampm/ui";

import { BACK_TO_INBOX } from "@/navigation/from-inbox";
import { INBOX } from "@/navigation/staff-area-list";

import { QUEUE_TITLE } from "./enquiries-header";
import type { WayBack } from "./enquiry-heading";
import { EnquiryPane } from "./enquiry-pane";
import { parseQueueAssignee, parseQueueStage, queueHref, type QueueParam } from "./queue-filter";

export interface StaffEnquiryDetailScreenProps {
  readonly enquiryId: string;
  /** The queue's stage filter, carried in the address so that the way back returns to the same list. */
  readonly stage?: QueueParam;
  /** The queue's owner filter, carried the same way. */
  readonly assignee?: QueueParam;
  /** Opened from the Inbox's Everything, where the way back goes to. */
  readonly isFromInbox?: boolean | undefined;
}

/**
 * One hotel request, a page of its own at every width (ARequestTeam, AmRequestTeam), with the way back to the list it was
 * opened from. Back returns there whether that page is under this one or not (a shared link opens this one alone).
 *
 *   <StaffEnquiryDetailScreen enquiryId={id} stage={stage} assignee={assignee} isFromInbox={from === "inbox"} />
 */
export function StaffEnquiryDetailScreen({
  enquiryId,
  stage,
  assignee,
  isFromInbox = false,
}: StaffEnquiryDetailScreenProps) {
  const router = useRouter();
  const queue = queueHref(parseQueueStage(stage), parseQueueAssignee(assignee));
  const back: WayBack = isFromInbox
    ? { onPress: () => router.dismissTo(INBOX), label: BACK_TO_INBOX }
    : { onPress: () => router.dismissTo(queue), label: QUEUE_TITLE };
  return (
    <Screen width="wide">
      {/* Keyed: another request opened in its place starts afresh, with no draft carried over. */}
      <EnquiryPane key={enquiryId} enquiryId={enquiryId} back={back} />
    </Screen>
  );
}
