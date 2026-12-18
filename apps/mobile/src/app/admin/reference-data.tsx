import { ReferenceDataScreen } from "@/features/admin/reference-data-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function ReferenceDataRoute() {
  return <ReferenceDataScreen tabBar={<AppTabBar />} />;
}
