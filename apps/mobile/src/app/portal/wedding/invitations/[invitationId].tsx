import { useLocalSearchParams } from "expo-router";

import { WeddingInvitationScreen } from "@/features/portal/wedding-invitation-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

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
