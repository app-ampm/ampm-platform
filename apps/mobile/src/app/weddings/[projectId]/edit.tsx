import { useLocalSearchParams } from "expo-router";

import { WeddingFormScreen } from "@/features/weddings/wedding-form-screen";

export default function EditWeddingRoute() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return <WeddingFormScreen projectId={projectId} />;
}
