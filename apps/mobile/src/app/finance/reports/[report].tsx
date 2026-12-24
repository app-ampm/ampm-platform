import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { reportNamed } from "@/features/reports/report-names";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ReportScreen = teamScreen("ReportScreen");

export default function ReportRoute() {
  const { report } = useLocalSearchParams<{ report: string }>();
  return <ReportScreen report={reportNamed(report)} tabBar={<AppTabBar />} />;
}
