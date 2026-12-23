import { useLocalSearchParams } from "expo-router";

import { WeddingScreen } from "@/features/portal/wedding-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalWeddingInvitationsRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <WeddingScreen weddingId={wedding} section="invitations" tabBar={<AppTabBar />} />;
}
