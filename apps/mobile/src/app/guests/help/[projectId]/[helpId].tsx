import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const GuestHelpItemScreen = teamScreen("GuestHelpItemScreen");

/** TW-57, one of them. Another is another page: what is half chosen on the last one never carries over. */
export default function GuestHelpItemRoute() {
  const { projectId, helpId } = useLocalSearchParams<{ projectId: string; helpId: string }>();
  return (
    <GuestHelpItemScreen
      key={helpId}
      projectId={projectId}
      helpId={helpId}
      tabBar={<AppTabBar />}
    />
  );
}
