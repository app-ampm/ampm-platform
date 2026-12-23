import { useLocalSearchParams } from "expo-router";

import { WeddingFormScreen } from "@/features/weddings/wedding-form-screen";

export default function NewWeddingRoute() {
  const { client } = useLocalSearchParams<{ client?: string }>();
  return <WeddingFormScreen clientId={client} />;
}
