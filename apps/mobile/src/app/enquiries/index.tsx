import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { parseQueueAssignee, parseQueueStage } from "@/features/consultancy-admin/queue-filter";
import { AppTabBar } from "@/navigation/app-tab-bar";

const StaffEnquiriesListScreen = teamScreen("StaffEnquiriesListScreen");

export default function StaffEnquiriesRoute() {
  const { stage, assignee } = useLocalSearchParams<{ stage?: string; assignee?: string }>();
  return (
    <StaffEnquiriesListScreen
      tabBar={<AppTabBar />}
      stage={parseQueueStage(stage)}
      assignee={parseQueueAssignee(assignee)}
    />
  );
}
