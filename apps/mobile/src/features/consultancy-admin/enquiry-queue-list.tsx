import { useStaffEnquiryPipeline, type useStaffEnquiries } from "@ampm/api-client";
import type { HotelEnquiryStaffPage } from "@ampm/core";
import { Columns, Stack, Text, useLayoutAt, type PageLink } from "@ampm/ui";

import { EnquiryQueueStage } from "./enquiry-queue-stage";
import { EnquiryQueueStates } from "./enquiry-queue-states";
import { useSetQueueStage, type QueueFilter } from "./queue-filter";
import { isBoardOf, queueColumns, queueSections } from "./queue-stages";

export interface EnquiryQueueListProps extends QueueFilter {
  readonly enquiries: ReturnType<typeof useStaffEnquiries>;
  readonly linkTo: (enquiryId: string) => PageLink;
}

type LoadedProps = QueueFilter & {
  readonly page: HotelEnquiryStaffPage;
  readonly linkTo: (enquiryId: string) => PageLink;
};

/** Said while the API holds more than it hands over: how to reach the rest, or that this stage has more. */
function MoreNote({ stage }: Pick<QueueFilter, "stage">) {
  return (
    <Text tone="muted" className="text-sm">
      {stage === null || stage === "waiting"
        ? "These have waited longest. Choose a stage to see the rest."
        : "These have waited longest. This stage holds more."}
    </Text>
  );
}

/** The requests by stage: columns side by side at a desk, one stage under another below it. */
function ByStage({ page, linkTo, ...filter }: LoadedProps) {
  const isDesk = useLayoutAt("lg");
  const stages = useStaffEnquiryPipeline().data?.stages;
  const setStage = useSetQueueStage();
  const isBoard = isDesk && isBoardOf(filter);
  const parts = (isBoard ? queueColumns : queueSections)(page.items, stages, filter);
  const now = Date.now();
  const content = parts.map((part) => (
    <EnquiryQueueStage
      key={part.stage}
      part={part}
      now={now}
      linkTo={linkTo}
      // Every stage's own list is a press away; the chosen one's is this one.
      onOpenStage={filter.stage === part.stage ? undefined : () => setStage(part.stage)}
      isColumn={isBoard}
    />
  ));
  return isBoard ? (
    <Columns gap={5} align="start" testID="enquiry-queue-board">
      {content}
    </Columns>
  ) : (
    <Stack gap={8}>{content}</Stack>
  );
}

/**
 * The requests by stage in the API's order, or why there are none: what has waited longest first. When there are more
 * than the API hands over, the foot of the list says how to reach them.
 */
export function EnquiryQueueList({ enquiries, stage, assignee, linkTo }: EnquiryQueueListProps) {
  return (
    <EnquiryQueueStates enquiries={enquiries} stage={stage} assignee={assignee}>
      {(page) => (
        <Stack gap={8} testID="enquiry-queue">
          <ByStage page={page} stage={stage} assignee={assignee} linkTo={linkTo} />
          {page.nextCursor === null ? null : <MoreNote stage={stage} />}
        </Stack>
      )}
    </EnquiryQueueStates>
  );
}
