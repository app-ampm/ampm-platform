import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ReferenceDataScreen = teamScreen("ReferenceDataScreen");

export default function ReferenceDataRoute() {
  return <ReferenceDataScreen tabBar={<AppTabBar />} />;
}
