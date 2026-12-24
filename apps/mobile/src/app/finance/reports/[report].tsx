import { useLocalSearchParams } from "expo-router";

import { reportNamed } from "@/features/reports/report-names";
import { ReportScreen } from "@/features/reports/report-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function ReportRoute() {
  const { report } = useLocalSearchParams<{ report: string }>();
  return <ReportScreen report={reportNamed(report)} tabBar={<AppTabBar />} />;
}
