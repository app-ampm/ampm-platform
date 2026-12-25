import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const SendInvitationScreen = teamScreen("SendInvitationScreen");

/** TW-41: sending an invitation the family said yes to. */
export default function SendInvitationRoute() {
  const { projectId, invitation } = useLocalSearchParams<{
    projectId: string;
    invitation?: string;
  }>();
  return (
    <SendInvitationScreen
      projectId={projectId}
      invitationId={firstParam(invitation)}
      tabBar={<AppTabBar />}
    />
  );
}
