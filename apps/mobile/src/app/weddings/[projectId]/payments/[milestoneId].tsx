import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const MilestoneScreen = teamScreen("MilestoneScreen");

export default function WeddingMilestoneRoute() {
  const { projectId, milestoneId } = useLocalSearchParams<{
    projectId: string;
    milestoneId: string;
  }>();
  // Another milestone is another page: a sheet open on the last one never carries over to it.
  return (
    <MilestoneScreen
      key={milestoneId}
      projectId={projectId}
      milestoneId={milestoneId}
      tabBar={<AppTabBar />}
    />
  );
}
