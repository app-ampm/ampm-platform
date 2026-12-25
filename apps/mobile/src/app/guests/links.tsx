import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const GuestLinksScreen = teamScreen("GuestLinksScreen");

/** TW-54: the links a wedding's guests answer from. */
export default function GuestLinksRoute() {
  const { wedding, show } = useLocalSearchParams<{ wedding?: string; show?: string }>();
  return (
    <GuestLinksScreen
      // The page opened again from elsewhere, to look at something else.
      key={firstParam(show)}
      weddingId={firstParam(wedding)}
      show={firstParam(show)}
      tabBar={<AppTabBar />}
    />
  );
}
