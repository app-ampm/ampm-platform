import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { firstParam } from "@/navigation/params";

const GuestImportScreen = teamScreen("GuestImportScreen");

export default function GuestImportRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <GuestImportScreen weddingId={firstParam(wedding)} />;
}
