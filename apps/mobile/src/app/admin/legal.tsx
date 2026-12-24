import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const LegalTextsScreen = teamScreen("LegalTextsScreen");

export default function LegalTextsRoute() {
  return <LegalTextsScreen tabBar={<AppTabBar />} />;
}
