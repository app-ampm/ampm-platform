import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingInvitationScreen = clientScreen("WeddingInvitationScreen");

export default function PortalInvitationRoute() {
  const { invitationId, wedding } = useLocalSearchParams<{
    invitationId: string;
    wedding?: string;
  }>();
  return (
    <WeddingInvitationScreen
      invitationId={invitationId}
      weddingId={wedding}
      tabBar={<AppTabBar />}
    />
  );
}
