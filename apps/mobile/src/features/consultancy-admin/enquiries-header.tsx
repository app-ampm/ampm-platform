import { useStaffDashboard, useStaffEnquiryPipeline } from "@ampm/api-client";
import { ScreenHeader, Stack, useLayoutAt } from "@ampm/ui";

import { pipelineLine, queueTitle } from "./consultancy-admin.format";
import { EnquiryAssigneeFilter } from "./enquiry-assignee-filter";
import { EnquiryStageFilter } from "./enquiry-stage-filter";
import { useSetQueueAssignee, useSetQueueStage, type QueueFilter } from "./queue-filter";

/**
 * The top of the enquiries page (Admin-Enquiries, Team-Enquiry's list): how many wait on AMPM, how many
 * are open, and the filters over the whole width. The filters are the address's `stage` and `assignee`
 * params, so they hold while enquiries open beside the list and survive a refresh or a shared link.
 */
export function EnquiriesHeader({ stage, assignee }: QueueFilter) {
  const waiting = useStaffDashboard().data?.enquiries?.waiting;
  const pipeline = useStaffEnquiryPipeline().data;
  const setStage = useSetQueueStage();
  const setAssignee = useSetQueueAssignee();
  // Between a phone and a desk the title would share the line with the chips and break in two.
  const isDesk = useLayoutAt("lg");
  const owners = <EnquiryAssigneeFilter value={assignee} onChange={setAssignee} />;
  return (
    <Stack gap={3.5}>
      <ScreenHeader
        title={queueTitle(waiting)}
        subtitle={pipeline ? pipelineLine(pipeline) : undefined}
        actions={isDesk ? owners : undefined}
        testID="enquiries-header"
      />
      {isDesk ? null : owners}
      <EnquiryStageFilter value={stage} onChange={setStage} />
    </Stack>
  );
}
