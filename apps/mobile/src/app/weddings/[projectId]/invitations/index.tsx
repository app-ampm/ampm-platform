import { useLocalSearchParams } from "expo-router";

import { WeddingScreen } from "@/features/weddings/wedding-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function WeddingInvitationsRoute() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return <WeddingScreen projectId={projectId} section="invitations" tabBar={<AppTabBar />} />;
}
