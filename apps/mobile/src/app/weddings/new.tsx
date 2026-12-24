import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const WeddingFormScreen = teamScreen("WeddingFormScreen");

export default function NewWeddingRoute() {
  const { client } = useLocalSearchParams<{ client?: string }>();
  return <WeddingFormScreen clientId={client} />;
}
