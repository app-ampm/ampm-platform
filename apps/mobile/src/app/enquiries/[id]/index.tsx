import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { parseQueueAssignee, parseQueueStage } from "@/features/consultancy-admin/queue-filter";

const StaffEnquiryDetailScreen = teamScreen("StaffEnquiryDetailScreen");

export default function StaffEnquiryDetailRoute() {
  const { id, stage, assignee } = useLocalSearchParams<{
    id: string;
    stage?: string;
    assignee?: string;
  }>();
  return (
    <StaffEnquiryDetailScreen
      enquiryId={id}
      stage={parseQueueStage(stage)}
      assignee={parseQueueAssignee(assignee)}
    />
  );
}
