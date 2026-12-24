import { useLocalSearchParams } from "expo-router";

import { FunctionScreen } from "@/features/wedding-functions/function-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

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
