import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingScreen = teamScreen("WeddingScreen");

export default function WeddingInvitationsRoute() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return <WeddingScreen projectId={projectId} section="invitations" tabBar={<AppTabBar />} />;
}
