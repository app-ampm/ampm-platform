import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const WeddingFormScreen = teamScreen("WeddingFormScreen");

export default function EditWeddingRoute() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return <WeddingFormScreen projectId={projectId} />;
}
