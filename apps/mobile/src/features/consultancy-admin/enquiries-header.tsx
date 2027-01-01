import { useStaffDashboard, useStaffEnquiryPipeline } from "@ampm/api-client";
import { Row, ScreenHeader, Stack, useLayoutAt } from "@ampm/ui";

import { queueLine } from "./consultancy-admin.format";
import { EnquiryAssigneeFilter } from "./enquiry-assignee-filter";
import { EnquiryStageFilter } from "./enquiry-stage-filter";
import { useSetQueueAssignee, useSetQueueStage, type QueueFilter } from "./queue-filter";

/** The page's name, and the way back to it from a request. */
export const QUEUE_TITLE = "Hotel requests";

/**
 * The top of the requests' page (ARequestQueue): how many wait on AMPM, how many are open, and the filters. They are the
 * address's `stage` and `assignee` params, so they survive a refresh, a shared link and the way back from a request.
 */
export function EnquiriesHeader({ stage, assignee }: QueueFilter) {
  const waiting = useStaffDashboard().data?.enquiries?.waiting;
  const pipeline = useStaffEnquiryPipeline().data;
  const setStage = useSetQueueStage();
  const setAssignee = useSetQueueAssignee();
  const isDesk = useLayoutAt("lg");
  const owners = <EnquiryAssigneeFilter value={assignee} onChange={setAssignee} />;
  const stages = <EnquiryStageFilter value={stage} onChange={setStage} />;
  return (
    <Stack gap={5}>
      <ScreenHeader
        title={QUEUE_TITLE}
        subtitle={queueLine(waiting, pipeline)}
        testID="enquiries-header"
      />
      {isDesk ? (
        <Row gap={2.5} justify="between" wrap>
          {owners}
          {stages}
        </Row>
      ) : (
        <Stack gap={2.5}>
          {owners}
          {stages}
        </Stack>
      )}
    </Stack>
  );
}
