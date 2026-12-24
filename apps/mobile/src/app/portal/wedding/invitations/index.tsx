import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingScreen = clientScreen("WeddingScreen");

export default function PortalWeddingInvitationsRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <WeddingScreen weddingId={wedding} section="invitations" tabBar={<AppTabBar />} />;
}
