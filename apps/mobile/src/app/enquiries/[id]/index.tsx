import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { parseQueueAssignee, parseQueueStage } from "@/features/consultancy-admin/queue-filter";
import { isFromInbox } from "@/navigation/from-inbox";

const StaffEnquiryDetailScreen = teamScreen("StaffEnquiryDetailScreen");

export default function StaffEnquiryDetailRoute() {
  const { id, stage, assignee, from } = useLocalSearchParams<{
    id: string;
    stage?: string;
    assignee?: string;
    from?: string;
  }>();
  return (
    <StaffEnquiryDetailScreen
      enquiryId={id}
      stage={parseQueueStage(stage)}
      assignee={parseQueueAssignee(assignee)}
      isFromInbox={isFromInbox(from)}
    />
  );
}
