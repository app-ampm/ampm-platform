import { useLocalSearchParams } from "expo-router";

import { TaskScreen } from "@/features/tasks/task-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

/** TW-71, one task. Another task is another page: what is half typed on the last one never carries over. */
export default function TaskRoute() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  return <TaskScreen key={taskId} taskId={taskId} tabBar={<AppTabBar />} />;
}
