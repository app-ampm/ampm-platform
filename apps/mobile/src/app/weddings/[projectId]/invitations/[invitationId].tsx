import { useLocalSearchParams } from "expo-router";

import { InvitationScreen } from "@/features/wedding-invitations/invitation-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function WeddingInvitationRoute() {
  const params = useLocalSearchParams<{ projectId: string; invitationId: string }>();
  // Another invitation is another page: a sheet open on the last one never carries over to it.
  return <InvitationScreen key={params.invitationId} {...params} tabBar={<AppTabBar />} />;
}
