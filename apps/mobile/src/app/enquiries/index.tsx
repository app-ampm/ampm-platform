import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const StaffEnquiriesListScreen = teamScreen("StaffEnquiriesListScreen");

export default function StaffEnquiriesRoute() {
  const { stage, assignee } = useLocalSearchParams<{ stage?: string; assignee?: string }>();
  return <StaffEnquiriesListScreen tabBar={<AppTabBar />} stage={stage} assignee={assignee} />;
}
