import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const FunctionScreen = teamScreen("FunctionScreen");

export default function WeddingFunctionRoute() {
  const { projectId, functionId } = useLocalSearchParams<{
    projectId: string;
    functionId: string;
  }>();
  // Another function is another page: a form open on the last one never carries over to it.
  return (
    <FunctionScreen
      key={functionId}
      projectId={projectId}
      functionId={functionId}
      tabBar={<AppTabBar />}
    />
  );
}
